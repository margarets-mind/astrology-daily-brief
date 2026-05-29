# Setting Up Daily Execution

## Option 1: Cron (Mac/Linux)

1. Open crontab editor:
```bash
crontab -e
```

2. Add this line for 6am daily execution:
```
0 6 * * * cd /full/path/to/astrology-daily-brief && /usr/bin/node index.js >> /tmp/astro-brief.log 2>&1
```

3. Replace `/full/path/to/astrology-daily-brief` with the actual path
4. Save and exit

To verify it's scheduled:
```bash
crontab -l
```

## Option 2: Railway (Cloud, Free Tier)

1. Push this repo to GitHub
2. Sign up at railway.app
3. Create new project from GitHub repo
4. Add environment variables in Railway dashboard:
   - ANTHROPIC_API_KEY
   - TWILIO_ACCOUNT_SID
   - TWILIO_AUTH_TOKEN
   - TWILIO_PHONE_NUMBER
   - YOUR_PHONE_NUMBER
   - GOOGLE_SHEET_ID
5. Upload google-credentials.json as a file
6. Add cron trigger: `0 6 * * *`

## Option 3: Render (Cloud, Free Tier)

Similar to Railway:
1. Create Cron Job on Render
2. Point to your GitHub repo
3. Set schedule: `0 6 * * *`
4. Add all environment variables
5. Deploy

## Testing the Schedule

Run manually to test:
```bash
cd /path/to/astrology-daily-brief
npm start
```

You should receive an SMS and see the brief logged to Google Sheets.

## Cron Syntax Reference

```
* * * * *
│ │ │ │ │
│ │ │ │ └─── Day of week (0-7, Sunday = 0 or 7)
│ │ │ └───── Month (1-12)
│ │ └─────── Day of month (1-31)
│ └───────── Hour (0-23)
└─────────── Minute (0-59)
```

Examples:
- `0 6 * * *` - Daily at 6am
- `0 6 * * 1-5` - Weekdays at 6am
- `0 6,18 * * *` - Daily at 6am and 6pm
- `0 */6 * * *` - Every 6 hours

## Troubleshooting

If cron isn't working:
1. Check cron is running: `ps aux | grep cron`
2. View cron logs: `tail -f /tmp/astro-brief.log`
3. Test absolute paths work
4. Ensure .env file is in the right location
