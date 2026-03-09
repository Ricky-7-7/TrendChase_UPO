'use strict';

const db = require('../../db');

class CarrelloDAO {
  constructor(database) {
    this.db = database;
  }

  //Ottieni tutti gli elementi nel carrello di un utente
  async getCartItems(userId) {
    const sql = `
      SELECT c.id, c.id_utente, c.id_prodotto, c.id_taglia_prodotto, c.quantita,
             p.nome, p.marca, p.prezzo, p.immagine, p.tipologia,
             tp.taglia
      FROM carrello c
      JOIN prodotti p ON c.id_prodotto = p.id
      JOIN taglie_prodotti tp ON c.id_taglia_prodotto = tp.id
      WHERE c.id_utente = ?
      ORDER BY c.id DESC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  // Aggiungi un prodotto al carrello
  async addToCart(userId, productId, tagliaId, quantity) {
    if (!userId || !productId || !tagliaId || !quantity) {
      throw new Error('Parametri mancanti: tutti i campi sono obbligatori');
    }
    
    userId = parseInt(userId);
    productId = parseInt(productId);
    tagliaId = parseInt(tagliaId);
    quantity = parseInt(quantity);
    
    if (isNaN(userId) || isNaN(productId) || isNaN(tagliaId) || isNaN(quantity)) {
      throw new Error('Parametri non validi: devono essere numeri');
    }
    
    console.log(`Debug - Aggiunta al carrello: userId=${userId}, productId=${productId}, tagliaId=${tagliaId}, quantity=${quantity}`);
    
    const prodottiDAO = require('./prodottidao');
    
    try {
      const tagliaInfo = await prodottiDAO.getSizeById(tagliaId);
  
      if (!tagliaInfo) {
        throw new Error(`Taglia con ID ${tagliaId} non trovata`);
      }
      
      const existingItem = await this.getCartItemByProductAndSize(userId, productId, tagliaId);
      let totalQuantity = quantity;
      
      if (existingItem) {
        totalQuantity += existingItem.quantita;
      }
      
      if (tagliaInfo.quantita < totalQuantity) {
        throw new Error('Quantità richiesta non disponibile');
      }
      
      if (existingItem) {
        return this.updateCartItemQuantity(existingItem.id, totalQuantity, userId);
      } 
      
      const sql = `
        INSERT INTO carrello (id_utente, id_prodotto, id_taglia_prodotto, quantita, taglia)
        VALUES (?, ?, ?, ?, ?)
      `;
      
      return new Promise((resolve, reject) => {
        this.db.run(sql, [userId, productId, tagliaId, quantity, tagliaInfo.taglia], function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        });
      });
    } catch (err) {
      console.error('Errore nell\'aggiunta al carrello:', err);
      throw err;
    }
  }

  // Verifica se un prodotto con una certa taglia è già nel carrello
  async getCartItemByProductAndSize(userId, productId, tagliaId) {
    const sql = `
      SELECT * FROM carrello 
      WHERE id_utente = ? AND id_prodotto = ? AND id_taglia_prodotto = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [userId, productId, tagliaId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  async updateCartItemQuantity(cartItemId, newQuantity, userId) {
    if (newQuantity <= 0) {
      return this.removeFromCart(cartItemId, userId);
    }
    
    const sql = `
      UPDATE carrello 
      SET quantita = ? 
      WHERE id = ? AND id_utente = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [newQuantity, cartItemId, userId], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Rimuovi una quantità specifica da un prodotto nel carrello
  async removeQuantityFromCart(cartItemId, quantityToRemove, userId) {
    const currentItem = await this.getCartItemById(cartItemId, userId);
    
    if (!currentItem) {
      throw new Error('Prodotto non trovato nel carrello');
    }
    
    const newQuantity = currentItem.quantita - quantityToRemove;
    
    if (newQuantity <= 0) {
      return this.removeFromCart(cartItemId, userId);
    } else {
      return this.updateCartItemQuantity(cartItemId, newQuantity, userId);
    }
  }

  // Ottieni un singolo item del carrello per ID
  async getCartItemById(cartItemId, userId) {
    const sql = `
      SELECT * FROM carrello 
      WHERE id = ? AND id_utente = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [cartItemId, userId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  // Rimuovi un prodotto dal carrello
  async removeFromCart(itemId, userId) {
    const sql = `DELETE FROM carrello WHERE id = ? AND id_utente = ?`;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [itemId, userId], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Calcola il totale del carrello
  async getCartTotal(userId) {
    const sql = `
      SELECT SUM(p.prezzo * c.quantita) as totale
      FROM carrello c
      JOIN prodotti p ON c.id_prodotto = p.id
      WHERE c.id_utente = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [userId], (err, row) => {
        if (err) reject(err);
        else resolve(row ? row.totale || 0 : 0);
      });
    });
  }

  // Svuota il carrello dopo l'ordine
  async clearCart(userId) {
    const sql = `DELETE FROM carrello WHERE id_utente = ?`;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [userId], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Svuota tutto il carrello di un utente
  async clearUserCart(userId) {
    const sql = "DELETE FROM carrello WHERE id_utente = ?";
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [userId], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }
}

module.exports = new CarrelloDAO(db);