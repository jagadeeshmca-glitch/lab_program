// models/Student.js
const mongoose = require('mongoose');
const bcrypt = require('bcrypt'); 

const studentSchema = new mongoose.Schema({
    name: { type: String, required: true },
    registerNumber: { type: String, required: true, unique: true },
    class: { type: String, default: 'N/A' },
    
    // AUTHENTICATION FIELDS
    password: { type: String, required: true }, 
    role: { type: String, enum: ['student', 'teacher'], default: 'student' },

    // Existing fields
    isAllocated: { type: Boolean, default: false },
});

// Pre-save hook: Hash password before saving
studentSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Method to compare password (used during login)
studentSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('Student', studentSchema);