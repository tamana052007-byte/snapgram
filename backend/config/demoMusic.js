const titlesByMood = {
  calm: [
    'Soft Focus', 'Blue Hour Hush', 'Slow Morning Light', 'Stillwater Notes', 'Gentle Tides',
    'Window Rain', 'Paper Clouds', 'Quiet Room', 'Featherlight', 'Evening Tea'
  ],
  upbeat: [
    'Sunday Window', 'Citrus Steps', 'Pocket of Sunshine', 'Daytrip Jive', 'Happy Little Loop',
    'Sidewalk Bloom', 'Lighthearted', 'Spark in Motion', 'Bright Side', 'Weekend Postcard'
  ],
  warm: [
    'Golden Hour Loop', 'Honeyed Sky', 'Amber Streets', 'Peach Light', 'Warm Horizons',
    'Dandelion Glow', 'Sunset Ribbon', 'Slow Gold', 'Hearthside', 'Golden Postcard'
  ],
  dreamy: [
    'Moss & Moonlight', 'Lavender Drift', 'Cloud Parade', 'Satin Skies', 'Moonlit Garden',
    'Velvet Comet', 'Drifting Petals', 'Sleepy Constellation', 'Silver Daydream', 'Blue Reverie'
  ],
  nature: [
    'Fern Trail', 'Wildflower Path', 'River Stones', 'Pine Needle Air', 'Meadow Notes',
    'Rain on Leaves', 'Creekside', 'Mountain Fern', 'Birdsong Morning', 'Open Field'
  ],
  focus: [
    'Clear Desk', 'Quiet Momentum', 'Small Steps', 'Steady Signal', 'Soft Geometry',
    'Deep Work Garden', 'Pencil Lines', 'Calm Current', 'Thought in Motion', 'Bright Routine'
  ],
  romantic: [
    'Postcard for Two', 'Warm Hands', 'Rose Window', 'Slow Dancing Lights', 'Meet Me at Dusk',
    'Little Promise', 'Sunday Together', 'Blush of June', 'Softly, Always', 'Heart in Bloom'
  ],
  cinematic: [
    'First Scene', 'Faraway Lights', 'After the Rain', 'Wide Open', 'Night Train',
    'Quiet Arrival', 'The Long Way Home', 'Silver Horizon', 'Almost There', 'Small Wonder'
  ],
  playful: [
    'Tiny Parade', 'Jellybean Sky', 'Puddle Jump', 'Peach Soda', 'Doodle Dance',
    'Bouncy Day', 'Confetti Pocket', 'Skipping Stones', 'Happy Accident', 'Lemon Twist'
  ],
  nostalgic: [
    'Old Film Summer', 'Little Keepsake', 'Backyard Radio', 'Polaroid Day', 'Familiar Road',
    'The Good Years', 'Sunday Album', 'Porchlight Memory', 'September Again', 'Home Movie'
  ]
};

const lyricsByMood = {
  calm: [
    'Let the window hold the morning',
    'We can leave the hurry at the door',
    'Every small breath finds its rhythm',
    'Quiet feels like coming home',
    'Soft light settles on the table',
    'Little waves can smooth the day',
    'I can hear the room grow gentle',
    'Time is taking the long way',
    'Keep this moment in the open',
    'Nothing more we need to chase'
  ],
  upbeat: [
    'We are turning down the sunny street',
    'New colors dancing at our feet',
    'Take the long way, take the bright way',
    'Every corner has a little beat',
    'Pocket full of plans and laughter',
    'Clouds are moving out of view',
    'One more step becomes a story',
    'There is room for something new',
    'Let the daylight find our faces',
    'We can make a small parade'
  ],
  warm: [
    'Golden light is leaning closer',
    'Evening paints the rooftops slow',
    'Warm air gathers in the garden',
    'We can let the whole world glow',
    'Amber skies above the water',
    'Every shadow softens blue',
    'Hold the hour like a postcard',
    'Let the sunlight travel through',
    'Summer stays a little longer',
    'Little sparks are all around'
  ],
  dreamy: [
    'Moonlight folds the hills in silver',
    'Clouds are sailing through my room',
    'We can wander past the edges',
    'Every star has space to bloom',
    'Softly drifting, softly turning',
    'Night is humming something new',
    'Moss and moonlight keep the secret',
    'I can leave a light for you',
    'Dreams are drawing open windows',
    'Let the quiet carry through'
  ],
  nature: [
    'Green leaves are keeping their own time',
    'Follow where the river bends',
    'Every fern becomes a landmark',
    'Morning starts among the stems',
    'Rain is tapping on the branches',
    'Wildflowers lean into the sun',
    'Footsteps soften on the footpath',
    'Here the day has just begun',
    'Pine air clears a little space',
    'We can listen as we roam'
  ],
  focus: [
    'One clear thought, then one more line',
    'Small steps make a steady sound',
    'Leave a little room for wonder',
    'Let the signal settle down',
    'Pencil marks become a pathway',
    'Morning gives the page its light',
    'Keep the rhythm kind and simple',
    'We are finding our own stride',
    'Every pause can help us notice',
    'Slow attention opens doors'
  ],
  romantic: [
    'Meet me where the roses open',
    'Two warm hands against the cold',
    'We can keep this little promise',
    'Every story starts untold',
    'Stay until the sky turns amber',
    'Take my laugh along with you',
    'Small goodbyes become tomorrows',
    'Every color feels brand new',
    'I will save this light between us',
    'We can let the evening bloom'
  ],
  cinematic: [
    'Somewhere past the last streetlight',
    'There is a road we have not known',
    'The rain lifts slowly from the pavement',
    'Every mile can lead us home',
    'Faraway lights begin to shimmer',
    'The first scene is ours to write',
    'Keep your eyes on the horizon',
    'We are moving into light',
    'Let the quiet build around us',
    'Something hopeful starts tonight'
  ],
  playful: [
    'Jump the puddle, miss by inches',
    'Draw a smile across the sky',
    'Every sidewalk has a secret',
    'We can make the minutes fly',
    'Lemon soda, paper airplanes',
    'Little jokes we keep on loop',
    'Spin the day around the corner',
    'Bring the whole bright world to you',
    'Confetti hiding in our pockets',
    'There is room to skip again'
  ],
  nostalgic: [
    'Old film colors in the hallway',
    'Summer sounds from down the street',
    'Little keepsakes in a shoebox',
    'Familiar roads beneath our feet',
    'Porchlight flickers on at seven',
    'Backyard radios find a tune',
    'Every photo keeps a doorway',
    'We can walk back there by noon',
    'September carries that old feeling',
    'Home is humming in the room'
  ]
};

const existingAudio = new Map([
  ['Soft Focus', 'soft-focus.wav'],
  ['Sunday Window', 'sunday-window.wav'],
  ['Golden Hour Loop', 'golden-hour-loop.wav'],
  ['Moss & Moonlight', 'moss-moonlight.wav']
]);

const titledTracks = Object.entries(titlesByMood).flatMap(([mood, titles]) =>
  titles.map((title) => ({ title, mood }))
);

export const demoMusic = titledTracks.map(({ title, mood }, index) => {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const moodIndex = titlesByMood[mood].indexOf(title);
  const lyrics = lyricsByMood[mood]
    .filter((_line, lineIndex) => [moodIndex, (moodIndex + 3) % 10, (moodIndex + 6) % 10, (moodIndex + 9) % 10].includes(lineIndex))
    .join('\n');
  return {
    id: `demo-${slug}`,
    title,
    mood,
    lyrics,
    filename: existingAudio.get(title) || `demo-${String(index + 1).padStart(3, '0')}.wav`,
    creator: 'Snapgram Studio'
  };
});
