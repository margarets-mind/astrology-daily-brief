require('dotenv').config();
const Astronomy = require('astronomy-engine');
const Anthropic = require('@anthropic-ai/sdk');
const twilio = require('twilio');
const fs = require('fs').promises;
const path = require('path');

// Initialize clients
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Configuration
const NATAL_CHART_PATH = path.join(__dirname, 'natal-chart.json');
const LIFE_CONTEXT_PATH = path.join(__dirname, 'life-context.json');
const YOUR_PHONE = process.env.YOUR_PHONE_NUMBER;
const TWILIO_PHONE = process.env.TWILIO_PHONE_NUMBER;

// Zodiac sign positions
const ZODIAC_SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
];

function getZodiacPosition(longitude) {
  const signIndex = Math.floor(longitude / 30);
  const degree = longitude % 30;
  return {
    sign: ZODIAC_SIGNS[signIndex],
    degree: degree.toFixed(1)
  };
}

async function loadConfig(filepath) {
  const data = await fs.readFile(filepath, 'utf8');
  return JSON.parse(data);
}

function getCurrentTransits(date) {
  const transits = {};
  
  const planets = [
    { name: 'Sun' },
    { name: 'Moon', body: Astronomy.Body.Moon },
    { name: 'Mercury', body: Astronomy.Body.Mercury },
    { name: 'Venus', body: Astronomy.Body.Venus },
    { name: 'Mars', body: Astronomy.Body.Mars },
    { name: 'Jupiter', body: Astronomy.Body.Jupiter },
    { name: 'Saturn', body: Astronomy.Body.Saturn },
    { name: 'Uranus', body: Astronomy.Body.Uranus },
    { name: 'Neptune', body: Astronomy.Body.Neptune },
    { name: 'Pluto', body: Astronomy.Body.Pluto }
  ];

  planets.forEach(planet => {
    let ecliptic;
    
    if (planet.name === 'Sun') {
      ecliptic = Astronomy.SunPosition(date);
    } else {
      const vec = Astronomy.GeoVector(planet.body, date, true);
      ecliptic = Astronomy.Ecliptic(vec);
    }
    
    const lon = ecliptic.elon || ecliptic.lon || 0;
    const lat = ecliptic.elat || ecliptic.lat || 0;
    
    transits[planet.name] = {
      longitude: lon,
      latitude: lat,
      ...getZodiacPosition(lon)
    };
  });

  return transits;
}

function calculateAspect(degree1, degree2) {
  let diff = Math.abs(degree1 - degree2);
  if (diff > 180) diff = 360 - diff;

  const aspects = [
    { name: 'conjunction', angle: 0, orb: 8 },
    { name: 'sextile', angle: 60, orb: 6 },
    { name: 'square', angle: 90, orb: 8 },
    { name: 'trine', angle: 120, orb: 8 },
    { name: 'opposition', angle: 180, orb: 8 }
  ];

  for (const aspect of aspects) {
    if (Math.abs(diff - aspect.angle) <= aspect.orb) {
      return {
        type: aspect.name,
        orb: Math.abs(diff - aspect.angle).toFixed(1)
      };
    }
  }

  return null;
}

function findActiveTransits(currentTransits, natalChart) {
  const activations = [];

  // Check transits to natal planets
  Object.entries(currentTransits).forEach(([transitPlanet, transitData]) => {
    Object.entries(natalChart.planets).forEach(([natalPlanet, natalData]) => {
      const natalLon = (ZODIAC_SIGNS.indexOf(natalData.sign) * 30) + parseFloat(natalData.degree);
      const aspect = calculateAspect(transitData.longitude, natalLon);
      
      if (aspect) {
        activations.push({
          type: 'planet-to-planet',
          transitPlanet,
          transitSign: transitData.sign,
          transitDegree: transitData.degree,
          natalPlanet,
          natalSign: natalData.sign,
          natalDegree: natalData.degree,
          aspect: aspect.type,
          orb: aspect.orb
        });
      }
    });
  });

  return activations;
}

async function generateInterpretation(activations, lifeContext) {
  const activationsText = activations.map(a => {
    return `${a.transitPlanet} in ${a.transitSign} ${a.aspect} natal ${a.natalPlanet} in ${a.natalSign} (orb: ${a.orb}°)`;
  }).join('\n');

  const prompt = `You are an expert astrologer creating a personalized daily transit brief.

NATAL CHART CONTEXT:
- Sun in Capricorn, Moon in Aries, Taurus Rising
- Focus on career (10th house stellium), independence (Aries Moon), stability (Taurus ASC)

TODAY'S ACTIVE TRANSITS:
${activationsText}

CURRENT LIFE CONTEXT:
Focus Areas: ${lifeContext.current_focus.join(', ')}
Active Themes: ${lifeContext.active_themes.join(', ')}

TASK:
Write a concise daily brief (under 600 characters) that describes the energy without prescribing specific actions. Your task:
1. Highlights the most significant transit today
2. Connects it to her current life situation  
3. Offers insight on what this energy supports (not specific actions to take)
4. Includes a brief learning note

Describe the transit energy - dont prescribe specific meetings or decisions.`;

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 400,
    messages: [{ role: 'user', content: prompt }]
  });

  return message.content[0].text;
}

async function sendSMS(message) {
  try {
    await twilioClient.messages.create({
      body: message,
      from: TWILIO_PHONE,
      to: YOUR_PHONE
    });
    console.log('✓ SMS sent successfully');
  } catch (error) {
    console.error('✗ SMS failed:', error.message);
  }
}

async function main() {
  console.log('=== Daily Astrology Brief ===');
  console.log(`Date: ${new Date().toLocaleDateString()}\n`);

  try {
    const natalChart = await loadConfig(NATAL_CHART_PATH);
    const lifeContext = await loadConfig(LIFE_CONTEXT_PATH);

    const now = new Date();
    const currentTransits = getCurrentTransits(now);
    
    console.log('Current Transits:');
    Object.entries(currentTransits).forEach(([planet, data]) => {
      console.log(`  ${planet}: ${data.sign} ${data.degree}°`);
    });

    const activations = findActiveTransits(currentTransits, natalChart);
    
    console.log(`\nActive Transits: ${activations.length}`);
    activations.forEach(a => {
      console.log(`  ${a.transitPlanet} ${a.aspect} natal ${a.natalPlanet} (orb: ${a.orb}°)`);
    });

    if (activations.length === 0) {
      console.log('\nNo significant transits today.');
      return;
    }

    console.log('\nGenerating interpretation...');
    const interpretation = await generateInterpretation(activations, lifeContext);
    console.log('\n--- BRIEF ---');
    console.log(interpretation);
    console.log('-------------\n');

    if (YOUR_PHONE && TWILIO_PHONE) {
      await sendSMS(interpretation);
    } else {
      console.log('⚠ SMS credentials not configured');
    }

    console.log('\n✓ Daily brief complete');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
