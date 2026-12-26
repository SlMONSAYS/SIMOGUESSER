# Release checks

The automated suite contains 13 engine tests and eight Playwright scenarios. The browser tests substitute a generated texture and tile responses, so they never need a cloud key or live image server. They cover mobile play, pin placement and clearing, fixed view, refresh, resume, replay, settings, the daily route, timeout with and without a guess, country streak, rings, notes, Street View handoff, failure recovery and endless play during a discovery outage. The engine suite includes a 1,000-round simulation.

Separate live checks in Chrome before publication included three five-round games with results and replay, movement, return to start, optional HD, a mobile-sized touch viewport, a Google Maps popup followed by a return to scoring, and a six-round endless run that received six distinct live panorama IDs. Visual review covered the home page, mode selection, panorama, map, rings and result layouts. The phone checks used emulation. No physical phone or Safari validation is claimed.

Before each release run npm run check. Open a real round on the deployed hostname and verify image credit, map labels, pin placement, the reveal and a second scene. A provider outage or a specific contributor removing an image can still affect future games. Test discovery again after changing providers or cross-origin handling.
