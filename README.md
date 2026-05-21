# Digital Dukan 🛍️

Digital Dukan is a modern, full-stack web application designed to help small business owners and shopkeepers create professional, mobile-friendly product landing pages in seconds. 

The goal of this project is to bridge the gap between physical retail and digital commerce by providing a zero-setup tool that leverages WhatsApp for order management.

## 🚀 Features

- **Multi-Product Support**: Create stores with multiple items, each with custom descriptions and pricing.
- **Image Gallery Integration**: Seamlessly upload product photos from your mobile gallery or use direct web links.
- **Dynamic Store URLs**: Each store gets a unique, shareable link stored in a cloud database.
- **WhatsApp Integration**: Customers can order directly by clicking a button, which opens WhatsApp with a pre-filled order message.
- **Fully Responsive**: Mobile-first design ensures a premium experience on every device.
- **Smart Pricing**: Automatically calculates and displays discount percentages and savings badges.

## 🌐 Live Demo
[Insert your Vercel URL here after deployment]

## 🛠️ Tech Stack
- **Frontend**: React 19, TypeScript, Lucide Icons
- **Styling**: Tailwind CSS
- **Animations**: Motion (Framer Motion)
- **Backend**: Firebase Firestore
- **Deployment**: Vercel / GitHub Pages

## 📦 Deployment Instructions (Vercel)
1. Fork or clone this repository.
2. Connect your GitHub account to [Vercel](https://vercel.com).
3. Import this project.
4. Add the following **Environment Variables** in Vercel Settings:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
5. Click **Deploy**.

## 📦 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- A Firebase project (for data persistence)

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/digital-dukan.git
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   Create a `.env` file based on `.env.example` and add your Firebase credentials.
4. Start the development server:
   ```bash
   npm run dev
   ```

## 📄 License
This project is licensed under the Apache 2.0 License.
