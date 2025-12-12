// models/Program.js
const mongoose = require('mongoose');

const programSchema = new mongoose.Schema({
    programId: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    description: String,
});

const Program = mongoose.model('Program', programSchema);

const initializePrograms = async () => {
    const count = await Program.countDocuments();
    if (count === 0) {
        const programsData = [];
        for (let i = 1; i <= 15; i++) {
            programsData.push({
                programId: i,
                name: `Program ${i}: Lab Topic ${i}`,
                description: `Description for Lab Program ${i}.`
            });
        }
        await Program.insertMany(programsData);
        console.log('15 default programs initialized.');
    }
};

module.exports = { Program, initializePrograms };