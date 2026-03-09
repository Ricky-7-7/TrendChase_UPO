'use strict'

const express = require("express");
const router = express.Router();
const prodottiDAO = require('../models/dao/prodottidao');

router.get('/', async (req, res) => {
  try {
    const scarpe = await prodottiDAO.getProductsByType('scarpe', 4);
    const abbigliamento = await prodottiDAO.getProductsByType('abbigliamento', 4);

    res.render('home', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      scarpe: scarpe,
      abbigliamento: abbigliamento
    });
  } catch (err) {
    console.error('Errore nel caricamento dei prodotti per la home page:', err);
    res.render('home', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      error: 'Errore nel caricamento dei prodotti'
    });
  }
});

router.get('/abbigliamento', async (req, res) => {
  try {
    const abbigliamento = await prodottiDAO.getProductsByType('abbigliamento');

    res.render('abbigliamento', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      prodotti: abbigliamento
    });
  } catch (err) {
    console.error('Errore nel caricamento dell\'abbigliamento:', err);
    res.render('abbigliamento', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      error: 'Errore nel caricamento dei prodotti'
    });
  }
});

router.get('/scarpe', async (req, res) => {
  try {
    const scarpe = await prodottiDAO.getProductsByType('scarpe');

    res.render('scarpe', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      prodotti: scarpe
    });
  } catch (err) {
    console.error('Errore nel caricamento delle scarpe:', err);
    res.render('scarpe', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      error: 'Errore nel caricamento dei prodotti'
    });
  }
});

// Ricerca scarpe
router.get('/scarpe/cerca', async (req, res) => {
  try {
    const query = req.query.q || '';
    let prodotti = [];
    
    if (query.trim() !== '') {
      prodotti = await prodottiDAO.searchProductsByTypeAndQuery('scarpe', query);
    } else {
      prodotti = await prodottiDAO.getProductsByType('scarpe');
    }

    res.render('scarpe', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      prodotti: prodotti,
      query: query
    });
  } catch (err) {
    console.error('Errore nella ricerca delle scarpe:', err);
    res.render('scarpe', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      error: 'Errore nella ricerca dei prodotti',
      prodotti: []
    });
  }
});

// Ricerca abbigliamento
router.get('/abbigliamento/cerca', async (req, res) => {
  try {
    const query = req.query.q || '';
    let prodotti = [];
    
    if (query.trim() !== '') {
      prodotti = await prodottiDAO.searchProductsByTypeAndQuery('abbigliamento', query);
    } else {
      prodotti = await prodottiDAO.getProductsByType('abbigliamento');
    }

    res.render('abbigliamento', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      prodotti: prodotti,
      query: query
    });
  } catch (err) {
    console.error('Errore nella ricerca dell\'abbigliamento:', err);
    res.render('abbigliamento', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      error: 'Errore nella ricerca dei prodotti',
      prodotti: []
    });
  }
});

// Ricerca generale
router.get('/cerca', async (req, res) => {
  try {
    const query = req.query.q || '';
    let prodotti = [];
    
    if (query.trim() !== '') {
      prodotti = await prodottiDAO.searchProducts(query);
    } else {
      return res.redirect('/');
    }

    res.render('risultati-ricerca', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      prodotti: prodotti,
      query: query
    });
  } catch (err) {
    console.error('Errore nella ricerca:', err);
    res.render('risultati-ricerca', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      error: 'Errore nella ricerca dei prodotti',
      prodotti: [],
      query: req.query.q || ''
    });
  }
});

// Visualizzazione dettagliata prodotto
router.get('/prodotto/:id', async (req, res) => {
  try {
    const prodottoId = req.params.id;
    const prodotto = await prodottiDAO.getProductById(prodottoId);
    
    if (!prodotto) {
      return res.redirect('/');
    }
    
    res.render('visualizzazione_s_a', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      prodotto: prodotto
    });
  } catch (err) {
    console.error('Errore nel recupero del prodotto:', err);
    res.redirect('/');
  }
});

module.exports = router;
