// models/Allocation.js
const mongoose = require('mongoose');

const allocationSchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, unique: true },
    program1: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
    program2: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
    allocatedOn: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Allocation', allocationSchema);