const plainObject = (value) => typeof value?.toObject === 'function' ? value.toObject() : { ...value };

export function presentPublicStory(story, viewerId) {
  const visibleStory = plainObject(story);
  const reactions = visibleStory.reactions || [];
  const author = visibleStory.author;
  visibleStory.author = author
    ? Object.fromEntries(['_id', 'username', 'name', 'avatar'].filter((key) => author[key] !== undefined).map((key) => [key, author[key]]))
    : author;
  delete visibleStory.caption;
  delete visibleStory.tags;
  delete visibleStory.musicTitle;
  delete visibleStory.musicLyrics;
  delete visibleStory.views;
  delete visibleStory.questionReplies;
  delete visibleStory.reactions;
  delete visibleStory.hiddenFrom;
  visibleStory.stickers = (visibleStory.stickers || [])
    .map(plainObject)
    .filter((sticker) => !sticker.privateOnly)
    .map(({ privateOnly, ...sticker }) => sticker);
  if (visibleStory.poll) {
    const votes = visibleStory.poll.votes || [];
    visibleStory.poll = {
      question: visibleStory.poll.question,
      options: visibleStory.poll.options,
      voteCounts: visibleStory.poll.options.map((_, option) => votes.filter((vote) => vote.option === option).length),
      myVote: viewerId ? votes.find((vote) => String(vote.user?._id || vote.user) === String(viewerId))?.option ?? null : null
    };
  }
  if (visibleStory.quiz) {
    const responses = visibleStory.quiz.responses || [];
    visibleStory.quiz = {
      question: visibleStory.quiz.question,
      options: visibleStory.quiz.options,
      responseCounts: visibleStory.quiz.options.map((_, option) => responses.filter((response) => response.option === option).length),
      myResponse: viewerId ? responses.find((response) => String(response.user?._id || response.user) === String(viewerId))?.option ?? null : null
    };
  }
  visibleStory.reactionCounts = reactions.reduce((counts, reaction) => {
    counts[reaction.emoji] = (counts[reaction.emoji] || 0) + 1;
    return counts;
  }, {});
  return visibleStory;
}

export function presentPublicHighlight(highlight) {
  const visibleHighlight = plainObject(highlight);
  visibleHighlight.stories = (visibleHighlight.stories || []).map((story) => presentPublicStory(story));
  return visibleHighlight;
}
