// Recurring guests from the story (data/story.js STORY_GUESTS): Mina the
// food blogger, Priya's office, Jules and Sam. They come in on the days a
// story choice sends them, say something that shows they remember their last
// visit, and how this visit goes is saved for next time and decides which
// follow-up story the owner brings later.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { STORY_GUESTS, rememberGuest, guestLine } from '../data/story.js';

export const VIP_TIP = 2;          // the anniversary table, when it goes well
export const HAPPY_FROM = 0.35;    // patience left that counts as a good visit

export const StoryGuestMixin = {
  /** spawnParty(): a recurring guest walks in. */
  storyGuestArrives(def) {
    const sg = STORY_GUESTS[def.storyGuest];
    if (!sg) return;
    this.announce(`⭐ ${guestLine(this.career, def.storyGuest, 'arrive')}`);
  },

  /** The table prompt's tag for a recurring guest's table. */
  storyGuestTag(gs) {
    const g = gs.find(x => x.def.storyGuest);
    const sg = g && STORY_GUESTS[g.def.storyGuest];
    return sg ? `${sg.name}, ${sg.title}` : null;
  },

  /** payCheck() (happy or not) and guestLeavesAngry() (never happy). Returns the tip multiplier. */
  storyGuestLeaves(g, ratio, angry = false) {
    const id = g.def.storyGuest;
    if (!id || !this.career || g.storyDone) return 1;
    g.storyDone = true;
    const happy = !angry && ratio >= HAPPY_FROM && !g.wrongDish;
    rememberGuest(this.career, id, happy, this.career.day);
    this.storyVisit = { guest: id, happy };
    this.popText(g.sprite.x, g.sprite.y - 96, guestLine(this.career, id, 'leave', happy), happy ? '#ffe9a8' : '#ffb3b3');
    return happy && g.def.vip ? VIP_TIP : 1;
  },

  /** The day card's line about them. */
  storyVisitLine() {
    const v = this.storyVisit;
    const sg = v && STORY_GUESTS[v.guest];
    if (!sg) return null;
    const who = sg.title.startsWith('and ') ? `${sg.name} ${sg.title}` : `${sg.name}, ${sg.title},`;
    return `⭐ ${who} left ${v.happy ? 'happy' : 'unhappy'}. ${sg.they || 'They'} will remember.`;
  },
};
