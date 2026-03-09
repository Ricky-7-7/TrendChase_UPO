'use strict';

const db = require('../../db');

class ProdottiDAO {
  constructor(database) {
    this.db = database;
  }

  // Ottieni tutti i prodotti con le loro taglie
  async getAllProducts() {
    const sql = `
      SELECT p.*, GROUP_CONCAT(tp.id || ':' || tp.taglia || ':' || tp.quantita) as taglie_info
      FROM prodotti p
      LEFT JOIN taglie_prodotti tp ON p.id = tp.id_prodotto
      GROUP BY p.id
      ORDER BY p.id DESC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [], (err, rows) => {
        if (err) reject(err);
        else {
          const products = rows.map(row => {
            const product = { ...row };
            delete product.taglie_info;
            
            product.taglie = {};
            if (row.taglie_info) {
              row.taglie_info.split(',').forEach(info => {
                const [id, taglia, quantita] = info.split(':');
                product.taglie[taglia] = {
                  id: parseInt(id),
                  quantita: parseInt(quantita)
                };
              });
            }
            return product;
          });
          resolve(products);
        }
      });
    });
  }

  async getProductById(id) {
    const productSql = `SELECT * FROM prodotti WHERE id = ?`;
    const sizesSql = `SELECT * FROM taglie_prodotti WHERE id_prodotto = ?`;
    
    return new Promise((resolve, reject) => {
      this.db.get(productSql, [id], (err, product) => {
        if (err) return reject(err);
        if (!product) return resolve(null);
        
        this.db.all(sizesSql, [id], (err, sizes) => {
          if (err) return reject(err);

          product.taglie = {};
          sizes.forEach(size => {
            product.taglie[size.taglia] = {
              id: size.id,
              quantita: size.quantita
            };
          });
          
          resolve(product);
        });
      });
    });
  }
  
  // Ottieni dettagli di una taglia specifica
  async getSizeById(sizeId) {
    const sql = `
      SELECT tp.*, p.nome, p.marca, p.prezzo, p.tipologia, p.immagine
      FROM taglie_prodotti tp
      JOIN prodotti p ON tp.id_prodotto = p.id
      WHERE tp.id = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [sizeId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  // Aggiungi un nuovo prodotto o aggiorna un esistente con una nuova taglia
  async addProduct(product) {
    const checkProductSql = `
      SELECT id FROM prodotti 
      WHERE nome = ? AND marca = ? AND tipologia = ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.get(checkProductSql, [product.nome, product.marca, product.tipologia], async (err, existingProduct) => {
        if (err) return reject(err);
        
        try {
          let productId;
          
          if (existingProduct) {
            productId = existingProduct.id;
          } else {
            const insertProductSql = `
              INSERT INTO prodotti (nome, marca, prezzo, tipologia, immagine)
              VALUES (?, ?, ?, ?, ?)
            `;
            
            const result = await new Promise((resolve, reject) => {
              this.db.run(insertProductSql, 
                [product.nome, product.marca, product.prezzo, product.tipologia, product.immagine],
                function(err) {
                  if (err) reject(err);
                  else resolve({ id: this.lastID });
                }
              );
            });
            
            productId = result.id;
          }
          
          const checkSizeSql = `
            SELECT id, quantita FROM taglie_prodotti 
            WHERE id_prodotto = ? AND taglia = ?
          `;
          
          const existingSize = await new Promise((resolve, reject) => {
            this.db.get(checkSizeSql, [productId, product.taglia], (err, row) => {
              if (err) reject(err);
              else resolve(row);
            });
          });
          
          if (existingSize) {
            const updateSizeSql = `
              UPDATE taglie_prodotti 
              SET quantita = quantita + ? 
              WHERE id = ?
            `;
            
            await new Promise((resolve, reject) => {
              this.db.run(updateSizeSql, [product.quantita, existingSize.id], function(err) {
                if (err) reject(err);
                else resolve();
              });
            });
            
            resolve({
              id: productId,
              sizeId: existingSize.id,
              isNewProduct: !existingProduct,
              isNewSize: false,
              message: `Aggiornata quantità della taglia ${product.taglia} per ${product.nome}`
            });
          } else {
            const insertSizeSql = `
              INSERT INTO taglie_prodotti (id_prodotto, taglia, quantita)
              VALUES (?, ?, ?)
            `;
            
            const sizeResult = await new Promise((resolve, reject) => {
              this.db.run(insertSizeSql, [productId, product.taglia, product.quantita], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID });
              });
            });
            
            resolve({
              id: productId,
              sizeId: sizeResult.id,
              isNewProduct: !existingProduct,
              isNewSize: true,
              message: existingProduct ? 
                `Aggiunta nuova taglia ${product.taglia} al prodotto "${product.nome}"` :
                `Nuovo prodotto "${product.nome}" aggiunto con taglia ${product.taglia}`
            });
          }
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  // Aggiorna un prodotto esistente
  async updateProduct(id, product) {
    const updateProductSql = `
      UPDATE prodotti 
      SET nome = ?, marca = ?, prezzo = ?, tipologia = ?, immagine = ?
      WHERE id = ?
    `;
    
    const checkSizeSql = `
      SELECT id FROM taglie_prodotti 
      WHERE id_prodotto = ? AND taglia = ?
    `;
    
    const updateSizeSql = `
      UPDATE taglie_prodotti 
      SET quantita = ? 
      WHERE id = ?
    `;
    
    const insertSizeSql = `
      INSERT INTO taglie_prodotti (id_prodotto, taglia, quantita)
      VALUES (?, ?, ?)
    `;
    
    return new Promise((resolve, reject) => {
      this.db.run('BEGIN TRANSACTION', async (err) => {
        if (err) return reject(err);
        
        try {
          await new Promise((resolve, reject) => {
            this.db.run(updateProductSql, 
              [product.nome, product.marca, product.prezzo, product.tipologia, product.immagine, id],
              function(err) {
                if (err) reject(err);
                else resolve();
              }
            );
          });
          
          const existingSize = await new Promise((resolve, reject) => {
            this.db.get(checkSizeSql, [id, product.taglia], (err, row) => {
              if (err) reject(err);
              else resolve(row);
            });
          });
          
          if (existingSize) {
            await new Promise((resolve, reject) => {
              this.db.run(updateSizeSql, [product.quantita, existingSize.id], function(err) {
                if (err) reject(err);
                else resolve();
              });
            });
          } else {
            await new Promise((resolve, reject) => {
              this.db.run(insertSizeSql, [id, product.taglia, product.quantita], function(err) {
                if (err) reject(err);
                else resolve();
              });
            });
          }
          
          this.db.run('COMMIT');
          resolve({
            changes: true,
            message: `Prodotto "${product.nome}" aggiornato con successo`
          });
        } catch (error) {
          this.db.run('ROLLBACK');
          reject(error);
        }
      });
    });
  }

  // Elimina una taglia specifica di un prodotto
  async deleteSize(sizeId) {
    const sql = `DELETE FROM taglie_prodotti WHERE id = ?`;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [sizeId], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Elimina un prodotto
  async deleteProduct(id) {
    const sql = `DELETE FROM prodotti WHERE id = ?`;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
  }

  // Ricerca prodotti per tipo e query
  async searchProductsByTypeAndQuery(tipologia, query) {
    const sql = `
      SELECT p.*, GROUP_CONCAT(tp.id || ':' || tp.taglia || ':' || tp.quantita) as taglie_info
      FROM prodotti p
      LEFT JOIN taglie_prodotti tp ON p.id = tp.id_prodotto
      WHERE p.tipologia = ? AND (p.nome LIKE ? OR p.marca LIKE ?)
      GROUP BY p.id
      ORDER BY p.id DESC
    `;
    
    const searchTerm = `%${query}%`;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [tipologia, searchTerm, searchTerm], (err, rows) => {
        if (err) reject(err);
        else {
          const products = rows.map(row => {
            const product = { ...row };
            delete product.taglie_info;
            
            product.taglie = {};
            if (row.taglie_info) {
              row.taglie_info.split(',').forEach(info => {
                const [id, taglia, quantita] = info.split(':');
                product.taglie[taglia] = {
                  id: parseInt(id),
                  quantita: parseInt(quantita)
                };
              });
            }
            return product;
          });
          resolve(products);
        }
      });
    });
  }

  // Ricerca generale di prodotti 
  async searchProducts(query) {
    const sql = `
      SELECT p.*, GROUP_CONCAT(tp.id || ':' || tp.taglia || ':' || tp.quantita) as taglie_info
      FROM prodotti p
      LEFT JOIN taglie_prodotti tp ON p.id = tp.id_prodotto
      WHERE p.nome LIKE ? OR p.marca LIKE ?
      GROUP BY p.id
      ORDER BY p.id DESC
    `;
    
    const searchTerm = `%${query}%`;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [searchTerm, searchTerm], (err, rows) => {
        if (err) reject(err);
        else {
          const products = rows.map(row => {
            const product = { ...row };
            delete product.taglie_info;
            
            product.taglie = {};
            if (row.taglie_info) {
              row.taglie_info.split(',').forEach(info => {
                const [id, taglia, quantita] = info.split(':');
                product.taglie[taglia] = {
                  id: parseInt(id),
                  quantita: parseInt(quantita)
                };
              });
            }
            return product;
          });
          resolve(products);
        }
      });
    });
  }

  // Ottieni prodotti per tipologia
  async getProductsByType(tipologia, limit = null) {
    let sql = `
      SELECT p.*, GROUP_CONCAT(tp.id || ':' || tp.taglia || ':' || tp.quantita) as taglie_info
      FROM prodotti p
      LEFT JOIN taglie_prodotti tp ON p.id = tp.id_prodotto
      WHERE p.tipologia = ?
      GROUP BY p.id
      ORDER BY p.id DESC
    `;
    
    if (limit) {
      sql += ' LIMIT ?';
    }
    
    return new Promise((resolve, reject) => {
      const params = limit ? [tipologia, limit] : [tipologia];
      
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else {
          const products = rows.map(row => {
            const product = { ...row };
            delete product.taglie_info;
            
            product.taglie = {};
            if (row.taglie_info) {
              row.taglie_info.split(',').forEach(info => {
                const [id, taglia, quantita] = info.split(':');
                product.taglie[taglia] = {
                  id: parseInt(id),
                  quantita: parseInt(quantita)
                };
              });
            }
            return product;
          });
          resolve(products);
        }
      });
    });
  }

  // Aggiorna la quantità di una taglia dopo un ordine
  async updateProductQuantity(sizeId, quantityToSubtract) {
    const sql = `
      UPDATE taglie_prodotti 
      SET quantita = quantita - ? 
      WHERE id = ? AND quantita >= ?
    `;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [quantityToSubtract, sizeId, quantityToSubtract], function(err) {
        if (err) reject(err);
        else {
          if (this.changes === 0) {
            reject(new Error('Quantità non disponibile'));
          } else {
            resolve({ changes: this.changes });
          }
        }
      });
    });
  }
}

module.exports = new ProdottiDAO(db);