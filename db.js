"use strict"

const sqlite = require("sqlite3");
const DB_name = "TrendChase.db";

const db = new sqlite.Database('./' + DB_name, sqlite.OPEN_READWRITE, (err) => {
  if (err) {
    console.log('Errore nella connessione: ', err.message);
  } else {
    console.log('Connessione al database avvenuta con successo...');
    db.run('PRAGMA foreign_keys = ON', (err) => {
      if (err) {
        console.error("Errore nell'attivazione dei vincoli di chiave esterna:", err.message);
      }
    });
  }
});

module.exports = db;