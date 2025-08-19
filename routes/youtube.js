// const express = require('express');
// const axios = require('axios');
// const router = express.Router();

// router.get('/userdata', async (req, res) => {
//     if (!req.user || !req.user.accessToken) return res.status(401).json({ msg: 'Unauthorized' });

//     try {
//         // Get channel info
//         const channels = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
//             params: {
//                 part: 'snippet,statistics',
//                 mine: true,
//                 access_token: req.user.accessToken
//             }
//         });
//         // Add latest video analytics similarly via /videos API
//         res.json(channels.data.items[0]);
//     } catch (err) {
//         res.status(400).json({ msg: err.message });
//     }
// });

// module.exports = router;

const express = require("express");
const axios = require("axios");
const router = express.Router();

// Helper function to make YouTube API requests
async function makeYouTubeAPIRequest(url, accessToken, params = {}) {
  try {
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      params,
    });
    return response.data;
  } catch (error) {
    console.error("YouTube API Error:", error.response?.data || error.message);
    throw error;
  }
}

// Get comprehensive channel data and analytics
router.get("/userdata", async (req, res) => {
  if (!req.user || !req.user.accessToken) {
    return res.status(401).json({ msg: "Unauthorized" });
  }

  try {
    // 1. Get channel information
    const channelData = await makeYouTubeAPIRequest(
      "https://www.googleapis.com/youtube/v3/channels",
      req.user.accessToken,
      {
        part: "snippet,statistics,brandingSettings,status",
        mine: true,
      }
    );

    if (!channelData.items || channelData.items.length === 0) {
      return res.status(404).json({ msg: "No channel found" });
    }

    const channel = channelData.items[0];
    const channelId = channel.id;

    // 2. Get channel analytics from YouTube Analytics API
    const endDate = new Date().toISOString().split("T");
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T");

    const channelAnalytics = await makeYouTubeAPIRequest(
      "https://youtubeanalytics.googleapis.com/v2/reports",
      req.user.accessToken,
      {
        ids: `channel==${channelId}`,
        startDate,
        endDate,
        metrics:
          "views,likes,dislikes,comments,shares,estimatedMinutesWatched,subscribersGained,subscribersLost,averageViewDuration",
        dimensions: "day",
      }
    );

    // 3. Get recent videos
    const playlistsData = await makeYouTubeAPIRequest(
      "https://www.googleapis.com/youtube/v3/channels",
      req.user.accessToken,
      {
        part: "contentDetails",
        mine: true,
      }
    );

    const uploadsPlaylistId =
      playlistsData.items[0].contentDetails.relatedPlaylists.uploads;

    const recentVideos = await makeYouTubeAPIRequest(
      "https://www.googleapis.com/youtube/v3/playlistItems",
      req.user.accessToken,
      {
        part: "snippet",
        playlistId: uploadsPlaylistId,
        maxResults: 25,
      }
    );

    // 4. Get detailed video statistics
    const videoIds = recentVideos.items
      .map((item) => item.snippet.resourceId.videoId)
      .join(",");

    const videoStats = await makeYouTubeAPIRequest(
      "https://www.googleapis.com/youtube/v3/videos",
      req.user.accessToken,
      {
        part: "statistics,snippet,contentDetails",
        id: videoIds,
      }
    );

    // 5. Get individual video analytics
    const videoAnalytics = await Promise.all(
      videoStats.items.map(async (video) => {
        try {
          const analytics = await makeYouTubeAPIRequest(
            "https://youtubeanalytics.googleapis.com/v2/reports",
            req.user.accessToken,
            {
              ids: `channel==${channelId}`,
              startDate,
              endDate,
              metrics:
                "views,likes,dislikes,comments,shares,estimatedMinutesWatched,averageViewDuration,subscribersGained",
              dimensions: "video",
              filters: `video==${video.id}`,
              maxResults: 1,
            }
          );

          return {
            ...video,
            analytics: analytics.rows?.[0] || [],
          };
        } catch (error) {
          return {
            ...video,
            analytics: [],
          };
        }
      })
    );

    // 6. Get audience demographics (if available)
    let audienceData = null;
    try {
      audienceData = await makeYouTubeAPIRequest(
        "https://youtubeanalytics.googleapis.com/v2/reports",
        req.user.accessToken,
        {
          ids: `channel==${channelId}`,
          startDate,
          endDate,
          metrics: "viewerPercentage",
          dimensions: "ageGroup,gender",
          maxResults: 25,
        }
      );
    } catch (error) {
      console.log("Audience demographics not available");
    }

    // 7. Get traffic sources
    let trafficSources = null;
    try {
      trafficSources = await makeYouTubeAPIRequest(
        "https://youtubeanalytics.googleapis.com/v2/reports",
        req.user.accessToken,
        {
          ids: `channel==${channelId}`,
          startDate,
          endDate,
          metrics: "views",
          dimensions: "insightTrafficSourceType",
          maxResults: 10,
          sort: "-views",
        }
      );
    } catch (error) {
      console.log("Traffic sources not available");
    }

    // 8. Calculate analytics
    const calculateEngagementRate = (video) => {
      const views = parseInt(video.statistics.viewCount) || 0;
      const likes = parseInt(video.statistics.likeCount) || 0;
      const comments = parseInt(video.statistics.commentCount) || 0;

      return views > 0 ? (((likes + comments) / views) * 100).toFixed(2) : 0;
    };

    const totalViews =
      channelAnalytics.rows?.reduce((sum, row) => sum + (row[0] || 0), 0) || 0;
    const totalLikes =
      channelAnalytics.rows?.reduce((sum, row) => sum + (row[1] || 0), 0) || 0;
    const totalComments =
      channelAnalytics.rows?.reduce((sum, row) => sum + (row[3] || 0), 0) || 0;

    // 9. Compile comprehensive response
    const response = {
      channel: {
        ...channel,
        analytics: channelAnalytics,
      },
      recentVideos: videoAnalytics.map((video) => ({
        ...video,
        engagementRate: calculateEngagementRate(video),
      })),
      audienceData: audienceData?.rows || null,
      trafficSources: trafficSources?.rows || null,
      analytics: {
        totalViews,
        totalLikes,
        totalComments,
        averageEngagementRate:
          videoAnalytics.length > 0
            ? (
                videoAnalytics.reduce(
                  (sum, video) =>
                    sum + parseFloat(calculateEngagementRate(video)),
                  0
                ) / videoAnalytics.length
              ).toFixed(2)
            : 0,
        subscriberGrowth:
          channelAnalytics.rows?.reduce((sum, row) => sum + (row[7] || 0), 0) ||
          0,
        totalWatchTime:
          channelAnalytics.rows?.reduce((sum, row) => sum + (row[5] || 0), 0) ||
          0,
      },
    };

    res.json(response);
  } catch (error) {
    console.error("YouTube insights error:", error);
    res.status(400).json({
      msg: "Error fetching YouTube insights",
      error: error.response?.data?.error?.message || error.message,
    });
  }
});

// Get specific video analytics
router.get("/video/:videoId/analytics", async (req, res) => {
  if (!req.user || !req.user.accessToken) {
    return res.status(401).json({ msg: "Unauthorized" });
  }

  try {
    const endDate = new Date().toISOString().split("T")[0];
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const videoAnalytics = await makeYouTubeAPIRequest(
      "https://youtubeanalytics.googleapis.com/v2/reports",
      req.user.accessToken,
      {
        ids: "channel==MINE",
        startDate,
        endDate,
        metrics:
          "views,likes,dislikes,comments,shares,estimatedMinutesWatched,averageViewDuration,subscribersGained",
        dimensions: "day",
        filters: `video==${req.params.videoId}`,
      }
    );

    res.json(videoAnalytics);
  } catch (error) {
    res.status(400).json({ msg: error.message });
  }
});

module.exports = router;
