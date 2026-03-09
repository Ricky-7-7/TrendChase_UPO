'use strict'

const express = require("express");
const router = express.Router();
const controllo = require("../middleware/autorizzazioni");
const carrelloDAO = require('../models/dao/carrellodao');
const ordiniDAO = require('../models/dao/ordinidao');
const utentiDAO = require('../models/dao/utentidao');
const bcrypt = require('bcrypt');

router.use(controllo.isUser);

// Dashboard principale
router.get('/dashboard', async (req, res) => {
  res.redirect('/user/dashboard/carrello');
});

// Rotta per il carrello
router.get('/dashboard/carrello', async (req, res) => {
  try {
    const items = await carrelloDAO.getCartItems(req.user.id);
    const totale = await carrelloDAO.getCartTotal(req.user.id);

    const flashMessage = req.session.flashMessage;
    delete req.session.flashMessage;

    res.render('utente', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'carrello',
      title: 'Il tuo Carrello',
      items: items,
      totale: totale,
      flashMessage: flashMessage
    });
  } catch (err) {
    console.error('Errore nel recupero del carrello:', err);
    res.render('utente', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'carrello',
      title: 'Il tuo Carrello',
      error: 'Si è verificato un errore nel caricamento del carrello',
      items: [],
      totale: 0
    });
  }
});

// Aggiungi al carrello
router.post('/carrello/aggiungi', async (req, res) => {
  try {
    const { id_prodotto, id_taglia_prodotto, quantita, returnUrl } = req.body;

    if (!id_prodotto || !id_taglia_prodotto) {
      req.session.flashMessage = {
        type: 'error',
        message: 'Devi selezionare una taglia'
      };
      return res.redirect(returnUrl || '/user/dashboard/carrello');
    }

    // Aggiungi al carrello
    await carrelloDAO.addToCart(req.user.id, id_prodotto, id_taglia_prodotto, parseInt(quantita) || 1);

    req.session.flashMessage = {
      type: 'success',
      message: 'Prodotto aggiunto al carrello con successo!'
    };

    res.redirect('/user/dashboard/carrello');
  } catch (err) {
    console.error('Errore nell\'aggiunta al carrello:', err);

    req.session.flashMessage = {
      type: 'error',
      message: 'Errore: ' + err.message
    };

    return res.redirect(req.body.returnUrl || '/user/dashboard/carrello');
  }
});

// Rimuovi dal carrello
router.post('/dashboard/carrello/remove/:id', async (req, res) => {
  try {
    const itemId = req.params.id;
    await carrelloDAO.removeFromCart(itemId, req.user.id);

    const items = await carrelloDAO.getCartItems(req.user.id);
    const totale = await carrelloDAO.getCartTotal(req.user.id);

    res.render('utente', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'carrello',
      title: 'Il tuo Carrello',
      items: items,
      totale: totale,
      flashMessage: {
        type: 'success',
        message: 'Prodotto rimosso dal carrello'
      }
    });
  } catch (err) {
    console.error('Errore nella rimozione dal carrello:', err);

    const items = await carrelloDAO.getCartItems(req.user.id);
    const totale = await carrelloDAO.getCartTotal(req.user.id);

    res.render('utente', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'carrello',
      title: 'Il tuo Carrello',
      items: items,
      totale: totale,
      flashMessage: {
        type: 'error',
        message: 'Errore nella rimozione dal carrello'
      }
    });
  }
});

// Crea ordine
router.post('/dashboard/checkout', async (req, res) => {
  try {
    const totale = await carrelloDAO.getCartTotal(req.user.id);
    if (totale <= 0) {
      req.session.flashMessage = {
        type: 'warning',
        message: 'Il carrello è vuoto, non è possibile effettuare l\'ordine'
      };
      return res.redirect('/user/dashboard/carrello');
    }

    await ordiniDAO.createOrder(req.user.id, totale);
    req.session.flashMessage = {
      type: 'success',
      message: 'Ordine creato con successo!'
    };
    res.redirect('/user/dashboard/ordini');
  } catch (err) {
    console.error('Errore nella creazione dell\'ordine:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella creazione dell\'ordine: ' + err.message
    };
    res.redirect('/user/dashboard/carrello');
  }
});

// Mostra gli ordini dell'utente
router.get('/dashboard/ordini', async (req, res) => {
  try {
    const ordini = await ordiniDAO.getUserOrders(req.user.id);
    console.log('Ordini utente:', ordini);

    res.render('utente', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'ordini',
      title: 'I tuoi Ordini',
      ordini: ordini,
      flashMessage: req.session.flashMessage || null
    });
    delete req.session.flashMessage;
  } catch (err) {
    console.error('Errore nel recupero degli ordini:', err);
    res.render('utente', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      activeSection: 'ordini',
      title: 'I tuoi Ordini',
      error: 'Errore nel recupero degli ordini',
      ordini: []
    });
  }
});

// Rotta per il profilo utente
router.get('/dashboard/profilo', async (req, res) => {
  const flashMessage = req.session.flashMessage;
  delete req.session.flashMessage;

  res.render('utente', {
    user: req.user || null,
    isAuth: req.isAuthenticated(),
    activeSection: 'profilo',
    title: 'Il tuo Profilo',
    flashMessage: flashMessage
  });
});


// Elimina account utente
router.post('/dashboard/profilo/elimina', async (req, res) => {
  try {
    const { confirmPassword } = req.body;
    
    if (!confirmPassword) {
      req.session.flashMessage = {
        type: 'error',
        message: 'È necessario inserire la password per eliminare l\'account'
      };
      return res.redirect('/user/dashboard/profilo');
    }
    
    const user = await utentiDAO.getUserById(req.user.id);

    const isMatch = await bcrypt.compare(confirmPassword, user.password);
    if (!isMatch) {
      req.session.flashMessage = {
        type: 'error',
        message: 'La password inserita non è corretta'
      };
      return req.session.save(() => {
        res.redirect('/user/dashboard/profilo');
      });
    }
    
    await utentiDAO.deleteUser(req.user.id);

    // Logout dell'utente
    req.logout(function (err) {
      if (err) {
        console.error('Errore durante il logout:', err);
      }

      req.session.flashMessage = {
        type: 'success',
        message: 'Il tuo account è stato eliminato con successo. Grazie per aver utilizzato TrendChase.'
      };

      res.redirect('/authentication/login');
    });

  } catch (err) {
    console.error('Errore nell\'eliminazione dell\'account:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Si è verificato un errore durante l\'eliminazione dell\'account. Riprova più tardi.'
    };
    return req.session.save(() => {
      res.redirect('/user/dashboard/profilo');
    });
  }
});

// Visualizza dettagli ordine specifico
router.get('/dashboard/ordini/:id', async (req, res) => {
  try {
    if (!req.isAuthenticated()) {
      return res.redirect('/authentication/login');
    }

    const ordineId = req.params.id;
    const ordiniDAO = require('../models/dao/ordinidao');
    const ordine = await ordiniDAO.getOrderDetails(ordineId, req.user.id);

    if (!ordine) {
      return res.redirect('/user/dashboard/ordini?error=Ordine non trovato');
    }

    res.render('dettaglio-ordine', {
      user: req.user || null,
      isAuth: req.isAuthenticated(),
      ordine: ordine,
      title: `Dettaglio Ordine #${ordineId}`
    });
  } catch (err) {
    console.error('Errore nel recupero dei dettagli dell\'ordine:', err);
    res.redirect('/user/dashboard/ordini?error=Errore nel recupero dei dettagli dell\'ordine');
  }
});

// Aggiorna profilo
router.post('/dashboard/profilo/aggiorna', async (req, res) => {
  try {
    const { nome, email } = req.body;
    await utentiDAO.updateProfile(req.user.id, nome, email);

    req.user.nome = nome;
    req.user.email = email;

    req.session.flashMessage = {
      type: 'success',
      message: 'Profilo aggiornato con successo!'
    };
    res.redirect('/user/dashboard/profilo');
  } catch (err) {
    console.error('Errore nell\'aggiornamento del profilo:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nell\'aggiornamento del profilo: ' + err.message
    };
    res.redirect('/user/dashboard/profilo');
  }
});

// Cambia password
router.post('/dashboard/profilo/password', async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      req.session.flashMessage = {
        type: 'error',
        message: 'La nuova password e la conferma non corrispondono'
      };
      return res.redirect('/user/dashboard/profilo');
    }

    const user = await utentiDAO.getUserById(req.user.id);

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      req.session.flashMessage = {
        type: 'error',
        message: 'La password attuale non è corretta'
      };
      return res.redirect('/user/dashboard/profilo');
    }

    // Hash della nuova password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Aggiorna la password nel database
    await utentiDAO.updatePassword(req.user.id, hashedPassword);

    req.session.flashMessage = {
      type: 'success',
      message: 'Password aggiornata con successo!'
    };
    res.redirect('/user/dashboard/profilo');
  } catch (err) {
    console.error('Errore nel cambio password:', err);
    req.session.flashMessage = {
      type: 'error',
      message: 'Si è verificato un errore nel cambio della password'
    };
    res.redirect('/user/dashboard/profilo');
  }
});

// Aggiorna quantità nel carrello
router.post('/dashboard/carrello/update/:id', async (req, res) => {
  try {
    const itemId = req.params.id;
    const quantityToRemove = parseInt(req.body.quantityToRemove);

    if (!quantityToRemove || quantityToRemove <= 0) {
      req.session.flashMessage = {
        type: 'error',
        message: 'Quantità non valida'
      };
      return res.redirect('/user/dashboard/carrello');
    }

    await carrelloDAO.removeQuantityFromCart(itemId, quantityToRemove, req.user.id);

    req.session.flashMessage = {
      type: 'success',
      message: quantityToRemove === 1 ?
        'Prodotto rimosso dal carrello' :
        `Rimossi ${quantityToRemove} articoli dal carrello`
    };

    res.redirect('/user/dashboard/carrello');
  } catch (err) {
    console.error('Errore nell\'aggiornamento del carrello:', err);

    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nell\'aggiornamento del carrello: ' + err.message
    };

    res.redirect('/user/dashboard/carrello');
  }
});

// rimozione completa
router.post('/dashboard/carrello/remove/:id', async (req, res) => {
  try {
    const itemId = req.params.id;
    await carrelloDAO.removeFromCart(itemId, req.user.id);

    req.session.flashMessage = {
      type: 'success',
      message: 'Prodotto rimosso completamente dal carrello'
    };

    res.redirect('/user/dashboard/carrello');
  } catch (err) {
    console.error('Errore nella rimozione dal carrello:', err);

    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella rimozione dal carrello: ' + err.message
    };

    res.redirect('/user/dashboard/carrello');
  }
});

// API per i dettagli dell'ordine
router.get('/api/orders/:id', async (req, res) => {
  try {
    const ordineId = req.params.id;
    const ordine = await ordiniDAO.getOrderDetails(ordineId, req.user.id);

    if (!ordine) {
      return res.status(404).json({ error: 'Ordine non trovato' });
    }

    res.json(ordine);
  } catch (err) {
    console.error('Errore nel recupero dei dettagli dell\'ordine:', err);
    res.status(500).json({ error: 'Errore nel recupero dei dettagli dell\'ordine' });
  }
});

module.exports = router;