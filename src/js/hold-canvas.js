// hold-canvas.js: Experiment 2 on /experiments/. Draws a half-circle climbing hold.
const canvas = document.querySelector("#hold-canvas");

if (canvas) {
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "firebrick";
    ctx.beginPath();
    ctx.arc(100, 20, 60, 0, Math.PI);
    ctx.fill();
}
