'use strict';

const db = require('../../db');

class UtentiDAO {
  constructor(database) {
    this.db = database;
  }

  async getUser(email) {
    const sql = "SELECT * FROM utente WHERE email = ?";
    return new Promise((resolve, reject) => {
      this.db.get(sql, [email], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  async getUserById(id) {
    const sql = "SELECT * FROM utente WHERE id = ?";
    return new Promise((resolve, reject) => {
      this.db.get(sql, [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }
  // Inserisce un nuovo utente
  async newUser(user, HashedPassword) {
    const sql = "INSERT INTO utente (nome, email, password, tipo) VALUES (?, ?, ?, ?)";
    const params = [user.nome, user.email, HashedPassword, "utente"];

    return new Promise((resolve, reject) => {
      this.db.run(sql, params, (err) => {
        if (err) reject(err);
        else resolve({id: this.lastID});
      });
    });
  }
  
  // Aggiorna password utente
  async updatePassword(id, hashedPassword) {
    const sql = "UPDATE utente SET password = ? WHERE id = ?";
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [hashedPassword, id], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Aggiorna profilo utente
  async updateProfile(id, nome, email) {
    const sql = "UPDATE utente SET nome = ?, email = ? WHERE id = ?";
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [nome, email, id], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Elimina utente
  async deleteUser(id) {
    const sql = "DELETE FROM utente WHERE id = ?";
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }
}

module.exports = new UtentiDAO(db);