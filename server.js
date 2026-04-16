const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const app = express();

// Middleware
app.use(express.json());

// Serves files from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// 1. Create/Connect to the database file
const dbPath = path.join(__dirname, 'highscores.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error("Database connection error: ", err.message);
    } else {
        console.log('Connected to the SQLite highscores database.');
    }
});

// 2. Initialize the table with the 'difficulty' column
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT, 
        name TEXT, 
        score INTEGER, 
        difficulty TEXT,
        date DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// 3. API to Save Score
app.post('/api/save-score', (req, res) => {
    const { name, score, difficulty } = req.body;
    
    // SANITIZATION: Ensure difficulty is stored correctly
    // If difficulty is exactly 'hard', use 'hard'. Otherwise, use 'normal'.
    const mode = (difficulty && difficulty.toLowerCase() === 'hard') ? 'hard' : 'normal';

    const query = `INSERT INTO scores (name, score, difficulty) VALUES (?, ?, ?)`;
    
    db.run(query, [name, score, mode], function(err) {
        if (err) {
            console.error("Error saving score:", err.message);
            return res.status(500).json({ error: err.message });
        }
        console.log(`[DATABASE] NEW ENTRY: ${name} | Score: ${score} | Mode: ${mode.toUpperCase()}`);
        res.json({ message: "Score saved!", id: this.lastID });
    });
});

// 4. API to Get Top 10 High Scores
app.get('/api/highscores', (req, res) => {
    const requestedDifficulty = req.query.difficulty; 
    
    let query = "SELECT name, score, difficulty, date FROM scores";
    let params = [];

    if (requestedDifficulty) {
        query += " WHERE difficulty = ? ORDER BY score DESC LIMIT 10";
        params.push(requestedDifficulty.toLowerCase());
    } else {
        // Default: Show top 10 scores overall
        query += " ORDER BY score DESC LIMIT 10";
    }

    db.all(query, params, (err, rows) => {
        if (err) {
            console.error("Error fetching scores:", err.message);
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Start Server
const PORT = 3000;
app.listen(PORT, () => {
    console.log('===========================================');
    console.log(`   PAC-MAN ARCADE BACKEND: ONLINE`);
    console.log(`   PORT: ${PORT}`);
    console.log(`   DATABASE: highscores.db`);
    console.log('===========================================');
});