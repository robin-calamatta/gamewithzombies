// Short things the characters shout themselves: going down, helping somebody up, and their two moves.
const b = (down, up, a, c) => ({ down: [down], up: [up], m0: [a], m1: [c] });
export const BARKS = {
  dutch: b("Knees gave out. So did the rest of me.", "On your feet, kid.", "Turret's up!", "Beep beep!"), kit: b("Somebody? Anybody? Now?", "Up, up, up! You're okay!", "Let's go, team!", "Hah!"),
  sully: b("Don't touch the sword!", "Walk it off, legend.", "My turn!", "Coming through!"), doc: b("Medic! Oh. Right.", "Stay with me. There you go.", "Get inside the circle!", "This will sting!"),
  moose: b("Goalie's down!", "Up you get, bud.", "Come get me, ya beauties!", "Heads up!"), wren: b("I'm hit. I'm quiet, but I'm hit.", "Easy. Slow breaths.", "I see all of you.", "Gone."),
  pip: b("This is not a bit!", "Ta-da! You're alive!", "Who wants a present?", "Surprise!"), nan: b("I've had worse at bingo.", "Up you come, dear.", "Cool off!", "Hose!"),
  rook: b("Officer down. Sort of.", "On your feet. Shift's not over.", "Behind the shield!", "Tased!"), vera: b("Short circuit. Me, I mean.", "Rebooting you. Hold still.", "Clear!", "Go on, little guy."),
  echo: b("Cut the music, I'm down!", "Back in the mix!", "Drop it!", "Feel that?"), abel: b("Not like this. Not off the air.", "You're coming through loud and clear.", "Wake up, old friend.", "Send it on my mark!"),
  hattie: b("Cave-in! I'm the cave!", "Dug you out. You're welcome.", "Fire in the hole!", "Timber! Wrong job."), quill: b("Fascinating. I appear to be dying.", "Remarkable. You're alive.", "Do not touch the singularity!", "Minus one ninety-six!"),
  lou: b("Big Lou's on the floor!", "Get up, skinny.", "Now I'm hungry!", "Chop chop!"), basil: b("Eighty-six the chef!", "Order up! That's you.", "Kitchen's hot!", "Behind!"),
  ray: b("Biscuit, get help!", "Good human. Up.", "Go get 'em, Biscuit!", "Treats for everybody!"), sarge: b("I'm hit! Hold the line!", "On your feet, soldier!", "Resupply!", "Fire for effect!"),
  miko: b("Delivery's gonna be late!", "You're up. Five stars.", "Running the red!", "Special delivery!"), little: b("Ow. Friend down.", "Up! Up, friend!", "Family! Over here!", "Snack!"),
};
