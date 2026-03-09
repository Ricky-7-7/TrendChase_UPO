'use strict'

const express = require('express');
const router = express.Router();
const { check, validationResult } = require('express-validator');
const bcrypt = require('bcrypt');
const utentiDAO = require('../models/dao/utentidao');
const passport = require('../middleware/passport');

// GET Login
router.get('/login', (req, res) => {
  const errorMessage = req.session.messages ? req.session.messages[0] : null;
  req.session.messages = [];

  const flashMessage = req.session.flashMessage || (errorMessage ? {
    type: 'error',
    message: 'Errore di login: credenziali non valide'
  } : null);

  delete req.session.flashMessage;

  res.render('login', {
    user: req.user || null,
    isAuth: req.isAuthenticated(),
    flashMessage: flashMessage
  });
});

// GET Register
router.get('/register', (req, res) => {
  const flashMessage = req.session.flashMessage;
  delete req.session.flashMessage;

  res.render('register', {
    user: req.user || null,
    isAuth: req.isAuthenticated(),
    flashMessage: flashMessage
  });
});

// POST Register
router.post("/register", [
  check('nome').notEmpty().withMessage("Il nome è obbligatorio").matches(/^[A-Za-zÀ-ÖØ-öø-ÿ\s'-]+$/).withMessage('Il nome deve contenere solo lettere'),
  check('email').isEmail().withMessage('Inserisci un indirizzo email valido').notEmpty().withMessage("L\'email è obbligatoria"),
  check('password').isLength({ min: 8 }).withMessage('La password deve essere lunga almeno 8 caratteri'),
  check('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.password) {
      throw new Error('Le password non coincidono');
    }
    return true;
  }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    req.session.flashMessage = {
      type: 'error',
      message: 'Errori nella validazione: ' + errors.array().map(e => e.msg).join(', ')
    };
    return res.redirect('/authentication/register');
  }

  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    await utentiDAO.newUser(req.body, hashedPassword);

    req.session.flashMessage = {
      type: 'success',
      message: 'Registrazione completata con successo! Ora puoi accedere.'
    };

    res.redirect('/authentication/login');
  } catch (error) {
    console.log("Errore durante la registrazione: ", error);

    req.session.flashMessage = {
      type: 'error',
      message: 'Errore nella registrazione'
    };

    res.redirect('/authentication/register');
  }
});

// POST Login
router.post('/login', passport.authenticate('local', {
  failureRedirect: '/authentication/login',
  failureMessage: true
}), (req, res) => {
  req.session.flashMessage = {
    type: 'success',
    message: 'Login effettuato con successo!'
  };

  if (req.user.tipo === 'admin') {
    return res.redirect('/admin/dashboard');
  } else {
    return res.redirect('/user/dashboard');
  }
});

// GET Logout
router.get('/logout', (req, res) => {
  req.logout(function (err) {
    if (err) { return next(err); }

    req.session.flashMessage = {
      type: 'success',
      message: 'Logout effettuato con successo'
    };

    res.redirect('/authentication/login');
  });
});

module.exports = router;
