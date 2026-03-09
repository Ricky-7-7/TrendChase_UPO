'use strict';

const db = require('../../db');

class OrdiniDAO {
  constructor(database) {
    this.db = database;
  }

  // Crea un nuovo ordine con gli articoli dal carrello
  async createOrder(userId, totale) {
    const prodottiDAO = require('./prodottidao');
    const carrelloDAO = require('./carrellodao');
    
    const cartItems = await carrelloDAO.getCartItems(userId);
    
    if (cartItems.length === 0) {
      throw new Error('Il carrello è vuoto');
    }
    
    console.log('Creazione ordine per utente:', userId, 'totale:', totale, 'items:', cartItems.length);
    
    for (const item of cartItems) {
      const tagliaInfo = await prodottiDAO.getSizeById(item.id_taglia_prodotto);
      if (!tagliaInfo || tagliaInfo.quantita < item.quantita) {
        throw new Error(`Quantità non disponibile per ${item.nome} (taglia ${item.taglia})`);
      }
    }
    
    return new Promise((resolve, reject) => {
      this.db.run('BEGIN TRANSACTION', async err => {
        if (err) return reject(err);
        
        try {
          const orderId = await new Promise((resolve, reject) => {
            this.db.run(
              'INSERT INTO ordini (id_utente, totale) VALUES (?, ?)',
              [userId, totale],
              function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
              }
            );
          });
          
          console.log('Ordine creato con ID:', orderId);
          
          for (const item of cartItems) {
            await new Promise((resolve, reject) => {
              this.db.run(
                'INSERT INTO ordine_prodotti (id_ordine, id_prodotto, quantita, taglia, id_taglia_prodotto) VALUES (?, ?, ?, ?, ?)',
                [orderId, item.id_prodotto, item.quantita, item.taglia, item.id_taglia_prodotto],
                function(err) {
                  if (err) {
                    console.error('Errore inserimento prodotto:', err);
                    reject(err);
                  }
                  else resolve();
                }
              );
            });
            
            try {
              await prodottiDAO.updateProductQuantity(item.id_taglia_prodotto, item.quantita);
              console.log('Quantità aggiornata per:', item.nome, 'taglia:', item.taglia);
            } catch (err) {
              console.error('Errore aggiornamento quantità:', err);
              throw err;
            }
          }
           
          await carrelloDAO.clearCart(userId);
          
          this.db.run('COMMIT');
          console.log('Transazione completata con successo');
          resolve({ id: orderId });
        } catch (error) {
          console.error('Errore nella creazione ordine:', error);
          this.db.run('ROLLBACK');
          reject(error);
        }
      });
    });
  }

  // Ottieni dettagli specifici di un ordine
  async getOrderDetails(orderId, userId) {
    const orderSql = `
      SELECT * FROM ordini 
      WHERE id = ? AND id_utente = ?
    `;
    
    const productsSql = `
      SELECT op.*, p.nome, p.marca, p.prezzo, p.immagine, tp.taglia
      FROM ordine_prodotti op
      JOIN prodotti p ON op.id_prodotto = p.id
      JOIN taglie_prodotti tp ON op.id_taglia_prodotto = tp.id
      WHERE op.id_ordine = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(orderSql, [orderId, userId], (err, order) => {
        if (err) return reject(err);
        if (!order) return resolve(null);
        
        this.db.all(productsSql, [orderId], (err, products) => {
          if (err) return reject(err);
          
          order.prodotti = products;
          resolve(order);
        });
      });
    });
  }

  // Ottieni tutti gli ordini per pannello admin
  async getAllOrders() {
    const sql = `
      SELECT o.*, u.nome, u.email 
      FROM ordini o
      JOIN utente u ON o.id_utente = u.id
      ORDER BY o.data_ordine DESC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  // Ottieni dettagli di un ordine senza verifica dell'utente (per admin)
  async getOrderDetailsAdmin(orderId) {
    const orderSql = `
      SELECT o.*, u.nome, u.email 
      FROM ordini o
      JOIN utente u ON o.id_utente = u.id
      WHERE o.id = ?
    `;
    
    const productsSql = `
      SELECT op.*, p.nome, p.marca, p.prezzo, p.immagine
      FROM ordine_prodotti op
      JOIN prodotti p ON op.id_prodotto = p.id
      WHERE op.id_ordine = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(orderSql, [orderId], (err, order) => {
        if (err) return reject(err);
        if (!order) return resolve(null);
        
        this.db.all(productsSql, [orderId], (err, products) => {
          if (err) return reject(err);
          
          order.prodotti = products;
          resolve(order);
        });
      });
    });
  }

  // Ottieni tutti gli ordini di un utente
  async getUserOrders(userId) {
    const sql = `
      SELECT o.*, SUM(op.quantita) as numero_articoli
      FROM ordini o
      LEFT JOIN ordine_prodotti op ON o.id = op.id_ordine
      WHERE o.id_utente = ?
      GROUP BY o.id
      ORDER BY o.data_ordine DESC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  // Elimina tutti gli ordini di un utente
  async deleteUserOrders(userId) {
    const sql = "DELETE FROM ordini WHERE id_utente = ?";
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [userId], function(err) {
        if (err) return reject(err);
        resolve({ changes: this.changes });
      });
    });
  }
}

module.exports = new OrdiniDAO(db);