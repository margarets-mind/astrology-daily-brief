#!/bin/bash

echo "=== Astrology Daily Brief Setup Checklist ==="
echo ""

# Check if .env exists
if [ -f .env ]; then
    echo "✓ .env file exists"
else
    echo "✗ .env file missing - copy .env.example to .env and fill in credentials"
fi

# Check if natal chart is configured
if [ -f natal-chart.json ]; then
    echo "✓ natal-chart.json exists"
else
    echo "✗ natal-chart.json missing"
fi

# Check if life context exists
if [ -f life-context.json ]; then
    echo "✓ life-context.json exists"
else
    echo "✗ life-context.json missing"
fi

# Check for Google credentials
if [ -f google-credentials.json ]; then
    echo "✓ google-credentials.json exists"
else
    echo "⚠ google-credentials.json missing (Google Sheets logging will be disabled)"
fi

# Check node_modules
if [ -d node_modules ]; then
    echo "✓ Dependencies installed"
else
    echo "✗ Run 'npm install' to install dependencies"
fi

echo ""
echo "Next steps:"
echo "1. Copy .env.example to .env and add your API keys"
echo "2. Get Google service account credentials (optional)"
echo "3. Run 'npm start' to test"
echo "4. Set up cron job for daily execution"
