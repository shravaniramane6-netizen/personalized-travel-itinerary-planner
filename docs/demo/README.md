# Demo video

`travel-planner-demo.mp4` - 2 minute 17 second walkthrough of the live app:
landing page, account creation, planner form, saved itinerary, day-by-day plan,
rewrite action, public share link, second-account isolation, mobile layout,
Kanban board and the repository.

Live app: https://travel-planner-web-opal.vercel.app

Note: during recording the Gemini free-tier daily quota was exhausted, so a
fresh Devbag (Konkan) trip could not be generated. The video shows the real
429 error the app returns instead of hiding it, then walks through a trip that
was generated earlier with the same model.

To regenerate the video: rebuild the frames and run
`ffmpeg -f concat -safe 0 -i list.txt -vf scale=1280:720 -c:v libx264 -crf 28 travel-planner-demo.mp4`.
