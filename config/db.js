// config/db.js

const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        // Attempt to connect to MongoDB using the URI from the .env file
        const conn = await mongoose.connect(process.env.MONGO_URI);

        console.log(`MongoDB Connected successfully.`);
    } catch (error) {
        // If the connection fails (e.g., mongod not running, bad URI)
        console.error(`Error connecting to MongoDB: ${error.message}`);
        // Exit the process immediately if the database isn't available
        process.exit(1); 
    }
};

module.exports = connectDB;