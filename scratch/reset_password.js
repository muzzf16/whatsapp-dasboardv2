const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../server/database.sqlite');
const db = new sqlite3.Database(dbPath);

const newPassword = 'RizkiMaulana123!';
const userId = 7;

async function resetPassword() {
    const salt = await bcrypt.genSalt(12);
    const hash = await bcrypt.hash(newPassword, salt);

    db.run('UPDATE users SET password = ? WHERE id = ?', [hash, userId], function(err) {
        if (err) {
            console.error('Error updating password:', err.message);
        } else {
            console.log(`Password for user ID ${userId} has been reset to: ${newPassword}`);
        }
        db.close();
    });
}

resetPassword();
