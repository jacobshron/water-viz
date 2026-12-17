import { initIntro } from './intro.js';
import { initMap } from './map.js';
import { initGraph } from './graph.js';

initIntro();
initMap();
initGraph();

// Auto scrolling
/* let inactivityTimer;
let autoScrolling = false;
let autoScrollInterval;

const inactivityDelay = 30e3; // 30 seconds
const scrollSpeed = 4; // pixels per interval

function stopAutoScroll() {
    autoScrolling = false;
    clearInterval(autoScrollInterval);
    resetInactivityTimer();
}

function startAutoScroll() {
    if (autoScrolling) return; // Prevent multiple intervals

    autoScrolling = true;

    autoScrollInterval = setInterval(() => {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {

            clearInterval(autoScrollInterval);
            autoScrolling = false;
            setTimeout(() => {
                window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                });
            }, 1000);

            // Wait for the return to finish before restarting the timer
            setTimeout(() => {
                resetInactivityTimer();
            }, 1500);

            return;
        }

        window.scrollBy({
            top: scrollSpeed,
            behavior: "instant"
        });

        // return to top when reaching the bottom of the page
    }, 20);
}

function resetInactivityTimer() {
    clearTimeout(inactivityTimer);

    inactivityTimer = setTimeout(() => {
        startAutoScroll();
    }, inactivityDelay);
}

// Listen for user interaction
["mousemove", "mousedown", "keydown", "touchstart"].forEach(event => {
    window.addEventListener(event, stopAutoScroll);
});

// Start the initial timer
resetInactivityTimer(); */