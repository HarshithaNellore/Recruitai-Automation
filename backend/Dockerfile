# Use the official Microsoft Playwright image (includes all necessary browser dependencies)
FROM mcr.microsoft.com/playwright:v1.42.0-jammy

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application
COPY . .

# Build the NestJS application
RUN npm run build

# Expose the port (Render/Railway injects PORT automatically)
EXPOSE 5000

# Start the application in production mode
CMD ["npm", "run", "start:prod"]
