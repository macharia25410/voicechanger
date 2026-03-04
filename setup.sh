# Create outputs directory if not exists
mkdir -p uploads outputs

# Frontend
cd frontend
npm install

# Backend
cd ../backend
npm install

# Create .env file from example
cp .env.example .env

echo "✅ Setup complete!"
echo "Run: npm run dev"
