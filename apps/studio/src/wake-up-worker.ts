// A worker's timer is not slowed down when the page is busy or hidden.
const TICK_MILLISECONDS = 25;

setInterval(() => {
  postMessage('tick');
}, TICK_MILLISECONDS);
