# Daily Astrology Brief

A personalized daily astrology transit system that:
- Calculates current planetary positions
- Identifies transits activating YOUR natal chart
- Generates contextual interpretations based on your current life focus
- Delivers via SMS every morning
- Logs all briefs to Google Sheets for pattern tracking

## How It Works

1. **Transit Calculation**: Uses Swiss Ephemeris (via astronomy-engine) to get exact planetary positions
2. **Activation Detection**: Finds transits within orb of your natal planets/angles
3. **Contextualization**: Claude API weaves transits into your current life themes
4. **Delivery**: SMS via Twilio at 6am daily
5. **Logging**: All briefs saved to Google Sheets for review

## Setup

### 1. Install Dependencies
```bash
cd astrology-daily-brief
npm install
```

### 2. Configure Your Natal Chart
Edit `natal-chart.json` with your birth data. Current config is for:
- Born: January 15, 1997, 1:00 PM
- Location: Windsor, Ontario
- Sun: Capricorn, Moon: Aries, Rising: Taurus

### 3. Set Your Life Context
Edit `life-context.json` whenever your focus shifts:
```json
{
  "current_focus": [
    "Your main projects/decisions"
  ],
  "active_themes": [
    "Keywords describing your current life phase"
  ],
  "questions_on_mind": [
    "Open questions you're navigating"
  ]
}
```

The script will reference this context when interpreting transits.

### 4. API Credentials

**Anthropic API** (for interpretations):
- Get key from: https://console.anthropic.com
- Free tier works fine (brief generation is ~500 tokens/day)

**Twilio** (for SMS):
- Sign up: https://www.twilio.com/try-twilio
- Get a phone number ($1-2/month)
- Find Account SID and Auth Token in console

**Google Sheets** (for logging):
1. Create a Google Cloud project
2. Enable Google Sheets API
3. Create service account + download JSON credentials
4. Save as `google-credentials.json` in this directory
5. Create a Google Sheet and share it with the service account email
6. Copy the Sheet ID from the URL

### 5. Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
# Edit .env with your actual keys
```

### 6. Test Run
```bash
node index.js
```

You should see:
- Current transit positions
- Active aspects to your natal chart
- Generated interpretation
- SMS sent confirmation
- Google Sheets log confirmation

## Scheduling

### Option 1: Cron (Linux/Mac)
```bash
crontab -e
# Add this line for daily 6am execution:
0 6 * * * cd /path/to/astrology-daily-brief && node index.js
```

### Option 2: Railway/Render (Cloud Hosting)
1. Push to GitHub
2. Deploy to Railway/Render (free tier)
3. Set up cron job in their dashboard
4. Add environment variables in their UI

### Option 3: Local Scheduler (Mac)
Use `launchd` - create a plist file in `~/Library/LaunchAgents/`

## Customization

### Adjust Orb Tolerance
In `index.js`, change `ORB_TOLERANCE` (default: 3°)

### Change SMS Length
In the Claude prompt, adjust max character limit (default: 400 for SMS)

### Add More Context Fields
Edit `life-context.json` structure and update the prompt in `generateInterpretation()`

### Filter Transit Types
Modify `findActiveTransits()` to only check specific planets (e.g., only outer planets)

## File Structure
```
astrology-daily-brief/
├── index.js                 # Main script
├── natal-chart.json         # Your birth chart data
├── life-context.json        # Current life focus (edit manually)
├── .env                     # API credentials
├── google-credentials.json  # Google service account key
├── package.json
└── README.md
```

## Maintenance

**Update life context** whenever your focus shifts:
```bash
nano life-context.json
# Edit and save
```

**View logs** in Google Sheets to spot patterns over time

**Adjust natal chart** if you refine your birth time or get a professional reading

## Example Output

```
Transit: Mars in Gemini square natal Neptune in Capricorn (orb: 2.1°)

You're feeling the tension between action and vision today. Mars squaring 
your natal Neptune can create fog around next steps—perfect timing to 
notice where you're forcing clarity vs. trusting the process. With Lucky's 
positioning still unresolved, this aspect suggests the answer isn't in 
aggressive analysis but in letting intuition surface. Neptune asks you to 
dissolve false certainties. Learning: Squares create productive friction 
that moves things forward once you stop resisting the discomfort.
```

## Troubleshooting

**No transits showing**: Increase `ORB_TOLERANCE` or check natal chart degrees
**SMS not sending**: Verify Twilio credentials and phone number format (+1...)
**Google Sheets failing**: Check service account email has edit access to sheet
**Empty interpretations**: Check Anthropic API key and credit balance

## Cost Estimate

- Anthropic API: ~$0.01/day (500 tokens)
- Twilio SMS: ~$0.0075/message = $2.30/month
- Google Sheets API: Free
- **Total: ~$2.50/month**

## Future Enhancements

- [ ] Add retrograde detection
- [ ] Lunar phase integration
- [ ] Multi-day transit forecasting
- [ ] Voice note option (elevenlabs)
- [ ] Web dashboard for reviewing patterns
- [ ] Integration with Innerbloom soul file

---

Built for learning astrology through lived experience, not generic horoscopes.
