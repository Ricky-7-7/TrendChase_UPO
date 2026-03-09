'use strict';

// Middleware per verificare se l'utente è admin
exports.isAdmin = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.flashMessage = {
      type: 'error',
      message: 'Accesso negato: devi effettuare il login come amministratore'
    };
    return res.redirect('/authentication/login');
  }

  if (req.user.tipo === 'admin') {
    return next();
  } 
  
  req.session.flashMessage = {
    type: 'error',
    message: 'Accesso negato: non hai i permessi necessari per accedere a questa area'
  };
  res.redirect('/');
};

// Middleware per verificare se l'utente è di tipo utente registrato
exports.isUser = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.flashMessage = {
      type: 'error',
      message: 'Accesso negato: devi effettuare il login per accedere a questa area'
    };
    return res.redirect('/authentication/login');
  }

  if (req.user.tipo === 'utente') {
    return next();
  }
  
  req.session.flashMessage = {
    type: 'error',
    message: 'Accesso negato: non hai i permessi necessari per accedere a questa area'
  };
  res.redirect('/');
};
