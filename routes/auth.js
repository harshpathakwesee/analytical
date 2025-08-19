const express = require('express');
const passport = require('passport');
const router = express.Router();
require('../strategies/instagram');
require('../strategies/youtube');

// Instagram
router.get('/instagram', passport.authenticate('instagram'));
router.get('/instagram/callback', passport.authenticate('instagram', {
    failureRedirect: '/auth/failed',
    session: true
}), (req, res) => {
    res.redirect(process.env.FRONTEND_URL || "http://localhost:3000");
});

// YouTube
router.get('/youtube', passport.authenticate('google', { scope: ['profile', 'email', 'https://www.googleapis.com/auth/youtube.readonly'] }));
router.get('/youtube/callback', passport.authenticate('google', {
    failureRedirect: '/auth/failed',
    session: true
}), (req, res) => {
    res.redirect(process.env.FRONTEND_URL || "http://localhost:3000");
});

router.get('/logout', (req, res) => {
    req.logout();
    res.sendStatus(200);
});

module.exports = router;
