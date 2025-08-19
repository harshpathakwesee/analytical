// const express = require('express');
// const axios = require('axios');
// const router = express.Router();

// router.get('/userdata', async (req, res) => {
//     if (!req.user || !req.user.accessToken) return res.status(401).json({ msg: 'Unauthorized' });

//     try {
//         const fields = 'id,username,profile_picture_url,biography,account_type,media_count,followers_count,follows_count';
//         // Call real endpoint
//         const result = await axios.get(`https://graph.instagram.com/me?fields=${fields}&access_token=${req.user.accessToken}`);
//         // Add further analytics: Post performance, etc.
//         res.json(result.data);
//     } catch (err) {
//         res.status(400).json({ msg: err.message });
//     }
// });

// module.exports = router;

const express = require('express');
const axios = require('axios');
const router = express.Router();

router.get('/userdata', async (req, res) => {
    if (!req.user || !req.user.accessToken) {
        return res.status(401).json({ msg: 'Unauthorized' });
    }

    try {
        // ✅ Basic Display API supported fields
        const fields = 'id,username,account_type,media';
        const result = await axios.get(
            `https://graph.instagram.com/me?fields=${fields}&access_token=${req.user.accessToken}`
        );

        // If you want media details
        const mediaResult = await axios.get(
            `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,permalink,timestamp&access_token=${req.user.accessToken}`
        );

        res.json({
            profile: result.data,
            media: mediaResult.data
        });
    } catch (err) {
        console.error(err.response?.data || err.message);
        res.status(400).json({ msg: err.message });
    }
});

module.exports = router;