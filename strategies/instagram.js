const passport = require('passport');
const InstagramStrategy = require('passport-facebook').Strategy; // Facebook Graph for Insta

passport.use('instagram', new InstagramStrategy({
    clientID: process.env.FB_APP_ID,
    clientSecret: process.env.FB_APP_SECRET,
    callbackURL: process.env.BACKEND_URL + '/auth/instagram/callback',
    profileFields: ['id', 'displayName', 'photos', 'email']
}, (accessToken, refreshToken, profile, done) => {
    // Store tokens and profile as needed
    return done(null, { profile, accessToken });
}));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));
