require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const connectDB = require('./config/db');
const { initializePrograms } = require('./models/Program');

// Route Imports
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const allocationRoutes = require('./routes/allocationRoutes');

// Create Express App
const app = express();

// Connect MongoDB
connectDB();

// Middleware
app.use(express.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static HTML / CSS / JS
app.use(express.static('public'));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/allocate', allocationRoutes);

// Default page
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});

// Port
const PORT = process.env.PORT || 5000;

// Start Server (ONLY ONCE)
app.listen(PORT, async () => {
    await initializePrograms();
    console.log(`Server running at http://localhost:${PORT}`);
});
