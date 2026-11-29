import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from './models/User.js';
import Post from './models/Post.js';

const featuredUsers = [
  { username: 'maya.frames', name: 'Maya Chen', email: 'maya@snapgram.dev', bio: 'Collecting little moments ✨', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80' },
  { username: 'leo.outdoors', name: 'Leo Brooks', email: 'leo@snapgram.dev', bio: 'Outside is my favorite place.', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80' },
  { username: 'nina.eats', name: 'Nina Patel', email: 'nina@snapgram.dev', bio: 'Good food, good people.', avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=80' }
];

const communityNames = [
  'Ava Morgan', 'Noah Bennett', 'Mia Rivera', 'Eli Parker', 'Sofia Brooks',
  'Liam Foster', 'Chloe Hayes', 'Mateo Reed', 'Zara Collins', 'Owen Carter',
  'Isla James', 'Ethan Price', 'Luna Bell', 'Aria Cooper', 'Kai Murphy',
  'Maya Turner', 'Leo Bailey', 'Nina Perry', 'Ezra Kelly', 'Ruby Ward',
  'Theo Gray', 'Ivy Ross', 'Luca Howard', 'Ella Hughes', 'Finn Sanders',
  'Amara Patel', 'Caleb Morris', 'Freya Stone', 'Julian Powell', 'Nova Griffin',
  'Rowan Diaz', 'Aisha Khan', 'Dylan West', 'Layla Bennett', 'Arlo Singh',
  'Elena Fox', 'Max Sullivan', 'Priya Shah', 'Jasper Cole', 'Sienna Brooks',
  'Miles Reed', 'Hazel Young', 'Oscar Kim', 'Niko Alvarez', 'Leila Hassan',
  'Milo Bennett', 'Nina James', 'Theo Brown', 'Clara Wright', 'Remy Laurent'
];

const avatarPhotos = [
  'photo-1534528741775-53994a69daeb',
  'photo-1500648767791-00dcc994a43e',
  'photo-1531123897727-8f129e1688ce',
  'photo-1506794778202-cad84cf45f1d',
  'photo-1544005313-94ddf0286df2',
  'photo-1508214751196-bcfd4ca60f91',
  'photo-1507003211169-0a1dd7228f2d',
  'photo-1494790108377-be9c29b29330',
  'photo-1524504388940-b1c1722653e1',
  'photo-1504257432389-52343af06ae3'
];

const communityUsers = communityNames.map((name, index) => {
  const [first, last] = name.toLowerCase().split(' ');
  const number = String(index + 1).padStart(2, '0');
  return {
    username: `${first}.${last}${number}`,
    name,
    email: `creator${number}@snapgram.dev`,
    bio: [
      'Collecting little moments ✨',
      'Good light, good company.',
      'A camera roll full of stories.',
      'Finding beauty in the everyday.',
      'Making room for more wonder.'
    ][index % 5],
    avatar: `https://images.unsplash.com/${avatarPhotos[index % avatarPhotos.length]}?auto=format&fit=crop&w=160&q=80`
  };
});

const photos = [
  'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=85'
];

const reelVideos = [
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  'https://videos.pexels.com/video-files/854521/854521-hd_1920_1080_25fps.mp4'
];

const photoCaptions = [
  'A little pause in the middle of everything 🌿',
  'Saving this light for later.',
  'A view worth taking the long way for.',
  'The weekend looked a little like this.',
  'Small details, big feelings.',
  'Somewhere I want to remember.',
  'Color found me on the way home.',
  'A soft reminder to look around.',
  'Good days, gathered slowly.',
  'A favorite corner of the world.'
];

const reelCaptions = [
  'A tiny bloom opening up 🌼',
  'Take the scenic route.',
  'A little sunshine for your scroll.',
  'Let the day move at its own pace.',
  'A few seconds outside is a reset.',
  'The kind of moment you replay.'
];

const extraReelCaptions = [
  'A quiet moment from the way home.',
  'The light was too good not to keep.',
  'A little color for the middle of the week.',
  'This is your reminder to take the long way.',
  'A tiny scene worth saving.',
  'Sound on for a slower afternoon.',
  'A view that made everyone pause.',
  'Somewhere between the plan and the detour.',
  'A small moment, on repeat.',
  'Today looked softer from here.',
  'A few frames of the good stuff.',
  'Let this one breathe for a second.'
];

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const password = await bcrypt.hash('snapgram123', 12);
  const users = await Promise.all([...featuredUsers, ...communityUsers].map((sample) =>
    User.findOneAndUpdate(
      { email: sample.email },
      { ...sample, password, role: 'user' },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
  ));
  await User.findOneAndUpdate({ email: 'admin@snapgram.dev' }, {
    username: 'snapgram.admin', name: 'Snapgram Admin', email: 'admin@snapgram.dev',
    password, role: 'admin'
  }, { upsert: true, new: true, setDefaultsOnInsert: true });

  const samplePosts = users.map((author, index) => ({
    author: author._id,
    imageUrl: photos[index % photos.length],
    mediaType: 'photo',
    caption: photoCaptions[index % photoCaptions.length],
    likes: [users[(index + 1) % users.length]._id, users[(index + 7) % users.length]._id]
  }));
  const reelAuthors = users.filter((_user, index) => index % 2 === 0);
  const sampleReels = reelAuthors.map((author, index) => ({
    author: author._id,
    imageUrl: reelVideos[index % reelVideos.length],
    mediaType: 'reel',
    caption: reelCaptions[index % reelCaptions.length],
    likes: [
      users[(index + 1) % users.length]._id,
      users[(index + 5) % users.length]._id,
      users[(index + 9) % users.length]._id
    ]
  }));
  const extraSampleReels = reelAuthors.map((author, index) => ({
    author: author._id,
    imageUrl: reelVideos[(index + 1) % reelVideos.length],
    mediaType: 'reel',
    caption: extraReelCaptions[index % extraReelCaptions.length],
    likes: [
      users[(index + 3) % users.length]._id,
      users[(index + 11) % users.length]._id,
      users[(index + 17) % users.length]._id
    ]
  }));

  await Promise.all([...samplePosts, ...sampleReels, ...extraSampleReels].map((post) =>
    Post.findOneAndUpdate(
      { author: post.author, mediaType: post.mediaType, caption: post.caption },
      post,
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    )
  ));

  console.log(`Seed complete: ${communityUsers.length} community users, ${samplePosts.length} photos, and ${sampleReels.length + extraSampleReels.length} reels.`);
  console.log('Demo password for seeded accounts: snapgram123');
} finally {
  await mongoose.disconnect();
}
