'use strict'

const express = require("express");
const router = express.Router();
const controllo = require("../middleware/autorizzazioni");
const prodottiDAO = require('../models/dao/prodottidao');
const ordiniDAO = require('../models/dao/ordinidao');
const utentiDAO = require('../models/dao/utentidao');
const { check, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const bcrypt = require('bcrypt');

// Configurazione multer per caricamento immagini
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'public/assets/')
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname))
  }
});

const upload = multer({
  storage: storage,
  fileFilter: function (req, file, cb) {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb('Errore: Solo immagini consentite!');
    }
  }
});

router.use(controllo.isAdmin);

// Dashboard principale
router.get('/dashboard', async (req, res) => {
  res.redirect('/admin/dashboard/prodotti');
});

// Dashboard con sezioni diverse
router.get('/dashboard/:section', async (req, res) => {
  const section = req.params.section;
  const validSections = ['prodotti', 'ordini', 'profilo'];

  if (!validSections.includes(section)) {
    return res.redirect('/admin/dashboard/prodotti');
  }

  try {
    let data = {};

    if (section === 'prodotti') {
      data.prodotti = await prodottiDAO.getAllProducts();
    }
    else if (section === 'ordini') {
      data.ordini = await ordiniDAO.getAllOrders();
    }

    const flashMessage = req.session.flashMessage;
    delete req.session.flashMessage;

    res.render('admin', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: section,
      title: getTitleBySection(section),
      ...data,
      flashMessage: flashMessage
    });
  } catch (err) {
    console.error(`Errore nel recupero dei dati per la sezione ${section}:`, err);
    res.render('admin', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: section,
      title: getTitleBySection(section),
      error: `Si è verificato un errore nel caricamento dei dati per la sezione ${section}`,
      flashMessage: null
    });
  }
});

// Dettagli ordine specifico
router.get('/dashboard/ordini/:id', async (req, res) => {
  try {
    const ordine = await ordiniDAO.getOrderDetailsAdmin(req.params.id);

    if (!ordine) {
      return res.redirect('/admin/dashboard/ordini');
    }

    res.render('dettaglio-ordine-admin', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      ordine: ordine,
      flashMessage: req.session.flashMessage || null
    });
    delete req.session.flashMessage;
  } catch (err) {
    console.error('Errore nel recupero dei dettagli dell\'ordine:', err);
    res.redirect('/admin/dashboard/ordini');
  }
});

// Aggiunta di un prodotto
router.post('/dashboard/prodotti/aggiungi', upload.single('immagine'), [
  check('nome').notEmpty().withMessage('Il nome è obbligatorio'),
  check('marca').notEmpty().withMessage('La marca è obbligatoria'),
  check('prezzo').isNumeric().withMessage('Il prezzo deve essere un numero'),
  check('taglia').notEmpty().withMessage('La taglia è obbligatoria'),
  check('quantita').isInt({ min: 0 }).withMessage('La quantità deve essere un numero intero positivo'),
  check('tipologia').isIn(['scarpe', 'abbigliamento']).withMessage('La tipologia deve essere scarpe o abbigliamento')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella validazione: ' + errors.array().map(e => e.msg).join(', ')
    };
    return res.redirect('/admin/dashboard/prodotti');
  }

  try {
    const product = {
      nome: req.body.nome,
      marca: req.body.marca,
      prezzo: parseFloat(req.body.prezzo),
      taglia: req.body.taglia,
      quantita: parseInt(req.body.quantita),
      tipologia: req.body.tipologia,
      immagine: req.file ? req.file.filename : 'default-product.jpg'
    };

    const result = await prodottiDAO.addProduct(product);
    req.session.flashMessage = {
      type: 'success',
      message: 'Prodotto aggiunto con successo!'
    };
    res.redirect('/admin/dashboard/prodotti');
  } catch (err) {
    console.error('Errore nell\'aggiunta del prodotto:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nell\'aggiunta del prodotto: ' + err.message
    };
    res.redirect('/admin/dashboard/prodotti');
  }
});

// Modifica di un prodotto
router.post('/dashboard/prodotti/modifica/:id', upload.single('immagine'), [
  check('nome').notEmpty().withMessage('Il nome è obbligatorio'),
  check('marca').notEmpty().withMessage('La marca è obbligatoria'),
  check('prezzo').isNumeric().withMessage('Il prezzo deve essere un numero'),
  check('taglia').notEmpty().withMessage('La taglia è obbligatoria'),
  check('quantita').isInt({ min: 0 }).withMessage('La quantità deve essere un numero intero positivo'),
  check('tipologia').isIn(['scarpe', 'abbigliamento']).withMessage('La tipologia deve essere scarpe o abbigliamento')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella validazione: ' + errors.array().map(e => e.msg).join(', ')
    };
    return res.redirect('/admin/dashboard/prodotti');
  }

  try {
    const oldProduct = await prodottiDAO.getProductById(req.params.id);

    const product = {
      nome: req.body.nome,
      marca: req.body.marca,
      prezzo: parseFloat(req.body.prezzo),
      taglia: req.body.taglia,
      quantita: parseInt(req.body.quantita),
      tipologia: req.body.tipologia,
      immagine: req.file ? req.file.filename : oldProduct.immagine
    };

    await prodottiDAO.updateProduct(req.params.id, product);
    req.session.flashMessage = {
      type: 'success',
      message: 'Prodotto modificato con successo!'
    };
    res.redirect('/admin/dashboard/prodotti');
  } catch (err) {
    console.error('Errore nella modifica del prodotto:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella modifica del prodotto: ' + err.message
    };
    res.redirect('/admin/dashboard/prodotti');
  }
});

// Eliminazione di un prodotto
router.post('/dashboard/prodotti/elimina/:id', async (req, res) => {
  try {
    await prodottiDAO.deleteProduct(req.params.id);
    req.session.flashMessage = {
      type: 'success',
      message: 'Prodotto eliminato con successo!'
    };
    res.redirect('/admin/dashboard/prodotti');
  } catch (err) {
    console.error('Errore nell\'eliminazione del prodotto:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nell\'eliminazione del prodotto: ' + err.message
    };
    res.redirect('/admin/dashboard/prodotti');
  }
});

// Ricerca prodotti
router.get('/dashboard/prodotti/cerca', async (req, res) => {
  const query = req.query.q || '';

  try {
    let prodotti = [];

    if (query.trim() !== '') {
      prodotti = await prodottiDAO.searchProducts(query);
    } else {
      prodotti = await prodottiDAO.getAllProducts();
    }

    res.render('admin', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'prodotti',
      title: 'Ricerca Prodotti',
      prodotti: prodotti,
      query: query
    });
  } catch (err) {
    console.error('Errore nella ricerca dei prodotti:', err);
    res.redirect('/admin/dashboard/prodotti');
  }
});

// Aggiorna profilo admin
router.post('/dashboard/profilo/aggiorna', [
  check('nome').notEmpty().withMessage('Il nome è obbligatorio'),
  check('email').isEmail().withMessage('Inserisci un indirizzo email valido')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { nome, email } = req.body;

    if (email !== req.user.email) {
      const existingUser = await utentiDAO.getUser(email);
      if (existingUser && existingUser.id !== req.user.id) {
        req.session.flashMessage = {
          type: 'error',
          message: 'Questa email è già in uso da un altro utente!'
        };
        return res.redirect('/admin/dashboard/profilo');
      }
    }

    await utentiDAO.updateProfile(req.user.id, nome, email);

    req.user.nome = nome;
    req.user.email = email;

    req.session.flashMessage = {
      type: 'success',
      message: 'Profilo aggiornato con successo!'
    };
    res.redirect('/admin/dashboard/profilo');
  } catch (err) {
    console.error('Errore nell\'aggiornamento del profilo:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nell\'aggiornamento del profilo: ' + err.message
    };
    res.redirect('/admin/dashboard/profilo');
  }
});

// Modifica o aggiunta di password
router.post('/dashboard/profilo/password', async (req, res) => {
  try {
    const { current_password, new_password, confirm_password } = req.body;
    
    if (new_password !== confirm_password) {
      req.session.flashMessage = {
        type: 'error',
        message: 'Le password non corrispondono. Riprova.'
      };
      return req.session.save(() => {
        res.redirect('/admin/dashboard/profilo');
      });
    }
    
    const user = await utentiDAO.getUserById(req.user.id);
  
    const isMatch = await bcrypt.compare(current_password, user.password);
    if (!isMatch) {
      req.session.flashMessage = {
        type: 'error',
        message: 'La password attuale non è corretta'
      };
      return req.session.save(() => {
        res.redirect('/admin/dashboard/profilo');
      });
    }
    
    const hashedPassword = await bcrypt.hash(new_password, 10);
    
    await utentiDAO.updatePassword(req.user.id, hashedPassword);
    
    req.session.flashMessage = {
      type: 'success',
      message: 'Password aggiornata con successo'
    };
    
    return req.session.save(() => {
      res.redirect('/admin/dashboard/profilo');
    });
  } catch (err) {
    console.error('Errore nell\'aggiornamento della password:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Si è verificato un errore nell\'aggiornamento della password'
    };
    return req.session.save(() => {
      res.redirect('/admin/dashboard/profilo');
    });
  }
});

// API per i dettagli dell'ordine (per il modal)
router.get('/api/orders/:id', async (req, res) => {
  try {
    const ordineId = req.params.id;
    const ordine = await ordiniDAO.getOrderDetailsAdmin(ordineId);

    if (!ordine) {
      return res.status(404).json({ error: 'Ordine non trovato' });
    }

    res.json(ordine);
  } catch (err) {
    console.error('Errore nel recupero dei dettagli dell\'ordine:', err);
    res.status(500).json({ error: 'Errore nel recupero dei dettagli dell\'ordine' });
  }
});

// API per ottenere le taglie di un prodotto
router.get('/api/products/:id/sizes', async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await prodottiDAO.getProductById(productId);

    if (!product) {
      return res.status(404).json({ error: 'Prodotto non trovato' });
    }

    const sizes = [];
    Object.entries(product.taglie || {}).forEach(([taglia, info]) => {
      sizes.push({
        id: info.id,
        taglia: taglia,
        quantita: info.quantita
      });
    });

    res.json(sizes);
  } catch (err) {
    console.error('Errore nel recupero delle taglie:', err);
    res.status(500).json({ error: 'Errore nel recupero delle taglie' });
  }
});

// Aggiungi una nuova taglia a un prodotto esistente
router.post('/dashboard/prodotti/aggiungi-taglia', async (req, res) => {
  try {
    const productId = req.body.id_prodotto;
    const product = await prodottiDAO.getProductById(productId);

    if (!product) {
      req.session.flashMessage = {
        type: 'error',
        message: 'Prodotto non trovato'
      };
      return res.redirect('/admin/dashboard/prodotti');
    }

    const newSize = {
      nome: product.nome,
      marca: product.marca,
      prezzo: product.prezzo,
      tipologia: product.tipologia,
      taglia: req.body.taglia,
      quantita: parseInt(req.body.quantita),
      immagine: product.immagine
    };

    const result = await prodottiDAO.addProduct(newSize);

    req.session.flashMessage = {
      type: 'success',
      message: `Taglia ${req.body.taglia} aggiunta con successo al prodotto "${product.nome}"`
    };
    res.redirect('/admin/dashboard/prodotti');
  } catch (err) {
    console.error('Errore nell\'aggiunta della taglia:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nell\'aggiunta della taglia: ' + err.message
    };
    res.redirect('/admin/dashboard/prodotti');
  }
});

// Rimuovi una taglia da un prodotto
router.post('/dashboard/prodotti/rimuovi-taglia/:id', async (req, res) => {
  try {
    const sizeId = req.params.id;
    await prodottiDAO.deleteSize(sizeId);

    req.session.flashMessage = {
      type: 'success',
      message: 'Taglia rimossa con successo'
    };
    res.redirect('/admin/dashboard/prodotti');
  } catch (err) {
    console.error('Errore nella rimozione della taglia:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella rimozione della taglia: ' + err.message
    };
    res.redirect('/admin/dashboard/prodotti');
  }
});

function getTitleBySection(section) {
  switch (section) {
    case 'prodotti': return 'Gestione Prodotti';
    case 'ordini': return 'Visualizza Ordini';
    case 'profilo': return 'Profilo Admin';
    default: return 'Dashboard Admin';
  }
}

module.exports = router;
