const idValue = (value) => String(value?._id || value);

export const canViewStory = (story, viewerId, followsAuthor) => {
  const authorId = idValue(story.author);
  if (authorId === idValue(viewerId)) return true;
  if (!followsAuthor) return false;
  if ((story.hiddenFrom || []).some((id) => idValue(id) === idValue(viewerId))) return false;
  if ((story.author.hiddenStoryFrom || []).some((id) => idValue(id) === idValue(viewerId))) return false;
  if (!story.closeFriendsOnly) return true;
  return (story.author.closeFriends || []).some((id) => idValue(id) === idValue(viewerId));
};
