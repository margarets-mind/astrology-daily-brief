require('dotenv').config();
const Astronomy = require('astronomy-engine');
const Anthropic = require('@anthropic-ai/sdk');
const twilio = require('twilio');
const { google } = require('googleapis');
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
const ORB_TOLERANCE = 3; // degrees for aspects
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
    { name: 'Sun', body: Astronomy.Body.Sun },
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
    const equator = Astronomy.Equator(planet.body, date, null, true, true);
    const ecliptic = Astronomy.Ecliptic(equator);
    transits[planet.name] = {
      longitude: ecliptic.elon,
      latitude: ecliptic.elat,
      ...getZodiacPosition(ecliptic.elon)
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
      const aspect = calculateAspect(transitData.longitude, natalData.degree);
      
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

    // Check transits to angles (ASC/MC)
    const ascAspect = calculateAspect(transitData.longitude, natalChart.rising.degree);
    if (ascAspect) {
      activations.push({
        type: 'planet-to-angle',
        transitPlanet,
        transitSign: transitData.sign,
        transitDegree: transitData.degree,
        angle: 'Ascendant',
        angleDegree: natalChart.rising.degree,
        aspect: ascAspect.type,
        orb: ascAspect.orb
      });
    }

    const mcAspect = calculateAspect(transitData.longitude, natalChart.mc.degree);
    if (mcAspect) {
      activations.push({
        type: 'planet-to-angle',
        transitPlanet,
        transitSign: transitData.sign,
        transitDegree: transitData.degree,
        angle: 'Midheaven',
        angleDegree: natalChart.mc.degree,
        aspect: mcAspect.type,
        orb: mcAspect.orb
      });
    }
  });

  return activations;
}

async function generateInterpretation(activations, lifeContext, currentTransits) {
  const activationsText = activations.map(a => {
    if (a.type === 'planet-to-planet') {
      return `${a.transitPlanet} in ${a.transitSign} ${a.aspect} natal ${a.natalPlanet} in ${a.natalSign} (orb: ${a.orb}°)`;
    } else {
      return `${a.transitPlanet} in ${a.transitSign} ${a.aspect} natal ${a.angle} (orb: ${a.orb}°)`;
    }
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
Questions: ${lifeContext.questions_on_mind.join(', ')}

TASK:
Write a concise, insightful daily brief (max 400 characters for SMS) that:
1. Highlights the most significant transit activation today
2. Connects it directly to her current life situation
3. Offers one practical insight or timing consideration
4. Includes a brief learning note about the astrological concept at play

Keep it practical, personal, and educational. No fluff. Write in second person.`;

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    messages: [{ role: 'user', content: prompt }]
  });

  return message.content[0].text;
}

async function sendSMS(message) {
  try {
    await twilioClient.messages.create({
      body: message.substring(0, 150),
      from: TWILIO_PHONE,
      to: YOUR_PHONE
    });
    console.log('✓ SMS sent successfully');
  } catch (error) {
    console.error('✗ SMS failed:', error.message);
  }
}

async function logToGoogleSheets(date, transits, interpretation) {
  // Initialize Google Sheets API
  const auth = new google.auth.GoogleAuth({
    keyFile: path.join(__dirname, 'google-credentials.json'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });

  const sheets = google.sheets({ version: 'v4', auth });
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;

  const values = [[
    date.toISOString().split('T')[0],
    JSON.stringify(transits),
    interpretation
  ]];

  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'Briefs!A:C',
      valueInputOption: 'RAW',
      resource: { values }
    });
    console.log('✓ Logged to Google Sheets');
  } catch (error) {
    console.error('✗ Google Sheets logging failed:', error.message);
  }
}

async function main() {
  console.log('=== Daily Astrology Brief ===');
  console.log(`Date: ${new Date().toLocaleDateString()}\n`);

  try {
    // Load configuration
    const natalChart = await loadConfig(NATAL_CHART_PATH);
    const lifeContext = await loadConfig(LIFE_CONTEXT_PATH);

    // Calculate current transits
    const now = new Date();
    const currentTransits = getCurrentTransits(now);
    
    console.log('Current Transits:');
    Object.entries(currentTransits).forEach(([planet, data]) => {
      console.log(`  ${planet}: ${data.sign} ${data.degree}°`);
    });

    // Find active transits to natal chart
    const activations = findActiveTransits(currentTransits, natalChart);
    
    console.log(`\nActive Transits: ${activations.length}`);
    activations.forEach(a => {
      if (a.type === 'planet-to-planet') {
        console.log(`  ${a.transitPlanet} ${a.aspect} natal ${a.natalPlanet} (orb: ${a.orb}°)`);
      } else {
        console.log(`  ${a.transitPlanet} ${a.aspect} ${a.angle} (orb: ${a.orb}°)`);
      }
    });

    if (activations.length === 0) {
      console.log('\nNo significant transits today.');
      return;
    }

    // Generate interpretation
    console.log('\nGenerating interpretation...');
    const interpretation = await generateInterpretation(activations, lifeContext, currentTransits);
    console.log('\n--- BRIEF ---');
    console.log(interpretation);
    console.log('-------------\n');

    // Send SMS
    if (YOUR_PHONE && TWILIO_PHONE) {
      await sendSMS(interpretation);
    } else {
      console.log('⚠ SMS credentials not configured');
    }

    // Log to Google Sheets
    if (process.env.GOOGLE_SHEET_ID) {
      await logToGoogleSheets(now, currentTransits, interpretation);
    } else {
      console.log('⚠ Google Sheets not configured');
    }

    console.log('\n✓ Daily brief complete');
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { main };
