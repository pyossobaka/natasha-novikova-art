const projects = [
  ["01", "I", "Plenty of Fish"],
  ["02", "II", "Red"],
  ["03", "III", "Nobody's gift, v.2"],
  ["04", "IV", "Please Forgive Me"],
  ["05", "V", "Dream Soup"],
  ["06", "VI", "Imposter"],
  ["07", "VII", "Nameless warrior", "?v=2"],
  ["08", "VIII", "Untitled", "?v=2"],
  ["09", "IX", "Use My Jinn Wisely", "?v=2"]
].map(([id, numeral, name, revision = ""]) => ({
  href: `#work-${id}`,
  numeral,
  name,
  title: `${numeral} - ${name}`,
  source: `works/${id}.jpg${revision}`,
  paperSource: `paper/${id}.webp${revision}`
}));

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const mobileProject = matchMedia("(max-width: 700px)");
const home = document.querySelector("#home");
const projectView = document.querySelector(".project-view");
const projectTitle = document.querySelector(".project-title");
const gallery = document.querySelector(".project-gallery");
const infoView = document.querySelector(".info-view");
const aboutCopy = document.querySelector(".about-copy");
const indexView = document.querySelector(".index-view");
const indexList = document.querySelector(".index-list");
const indexPreview = document.querySelector(".index-preview");
const indexLinks = projects.map(({href, title}, index) => {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = href;
  link.textContent = title;
  link.addEventListener("focus", () => selectIndexProject(index));
  item.append(link);
  item.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") selectIndexProject(index);
  });
  indexList.append(item);
  return link;
});
let indexSelection = 0;
let renderedIndex;
let indexAudio;
const carousel = document.querySelector(".home-carousel");
const homeCaption = document.querySelector(".home-project");
let captionTimer;
const homeCovers = document.querySelector(".home-covers");
// New works without a pre-rendered layer can still use the live SVG filter.
homeCovers.addEventListener("error", event => {
  const layer = event.target;
  if (!layer.matches(".home-paper:not(.live-filter)")) return;
  layer.classList.add("live-filter");
  layer.src = layer.previousElementSibling.src;
}, true);
const homeCards = projects.map(({href, name, source, paperSource}) => {
  const card = document.createElement("a");
  card.className = "home-cover";
  card.href = href;
  card.setAttribute("aria-label", name);

  const image = new Image();
  image.src = source;
  image.alt = "";
  image.draggable = false;

  const artwork = document.createElement("div");
  artwork.className = "home-artwork";
  const paper = new Image();
  paper.alt = "";
  paper.draggable = false;
  paper.src = paperSource;
  paper.className = "home-paper";
  artwork.append(image, paper);
  card.append(artwork);
  return card;
});

function copyHomeCard(card) {
  const copy = card.cloneNode(true);
  copy.tabIndex = -1;
  copy.setAttribute("aria-hidden", "true");

  return copy;
}

const carouselCards = [...homeCards.map(copyHomeCard), ...homeCards, ...homeCards.map(copyHomeCard)];
homeCovers.append(...carouselCards);

const homeIndicators = document.querySelector(".home-indicators");
const hoverDelay = 300;
const millisecondsPerWork = 1000;
let hoverTimer;
function cancelNumberHover() {
  clearTimeout(hoverTimer);
}
window.addEventListener("blur", cancelNumberHover);

const homeNumbers = projects.map(({href, title, numeral}, index) => {
  const link = document.createElement("a");
  link.href = href;
  link.textContent = numeral;
  link.setAttribute("aria-label", title);
  const angle = 2 * Math.PI * index / projects.length;
  link.style.left = `${50 + 50 * Math.sin(angle)}%`;
  link.style.top = `${50 - 50 * Math.cos(angle)}%`;
  function goToProject() {
    stopHomeAnimation();
    const half = Math.floor(projects.length / 2);
    const distance = projectAt(index - centeredHomeCard + half) - half;
    animateHomeTo(centeredHomeCard + distance);
  }

  link.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    cancelNumberHover();
    hoverTimer = setTimeout(goToProject, hoverDelay);
  });
  link.addEventListener("pointerleave", cancelNumberHover);
  link.addEventListener("pointercancel", cancelNumberHover);
  homeIndicators.append(link);
  return link;
});

let lightPointer;
let shadowFrame;

function updateShadow() {
  if (home.hidden || shadowFrame) return;
  shadowFrame = requestAnimationFrame(() => {
    shadowFrame = undefined;
    if (home.hidden) return;
    const card = carouselCards[centeredHomeCard];
    if (!lightPointer || reducedMotion.matches) {
      card.style.removeProperty("--art-shadow");
      return;
    }
    const image = card.querySelector("img");
    const rect = image.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - lightPointer.clientX;
    const dy = rect.top + rect.height / 2 - lightPointer.clientY;
    const distance = Math.hypot(dx, dy);
    // Keep the last direction at the exact center.
    if (distance < 1) return;
    const offset = 20 / distance;
    card.style.setProperty("--art-shadow", `${dx * offset}px ${dy * offset}px`);
  });
}

window.addEventListener("pointermove", event => {
  if (home.hidden || event.pointerType === "touch") return;
  lightPointer = event;
  updateShadow();
}, { passive: true });

function resetLight() {
  lightPointer = undefined;
  updateShadow();
}
document.documentElement.addEventListener("pointerleave", resetLight);
window.addEventListener("blur", resetLight);

const inactiveCards = new Set();
let homeEffectFrame;
let homePeriod = 0;
let centeredHomeCard = projects.length;
let activeHomeDot;
let homeAnimationFrame;
let settleTimer;
let touchingCarousel = false;

function stopHomeAnimation() {
  cancelNumberHover();
  clearTimeout(settleTimer);
  cancelAnimationFrame(homeAnimationFrame);
  homeAnimationFrame = undefined;
}

function animateHomeTo(index, duration) {
  clearTimeout(settleTimer);
  const card = carouselCards[index];
  if (!card || home.hidden || document.hidden) return;
  const start = carousel.scrollLeft;
  const rect = card.getBoundingClientRect();
  const viewport = carousel.getBoundingClientRect();
  const distance = rect.x + rect.width / 2 - (viewport.x + viewport.width / 2);
  if (!homePeriod || reducedMotion.matches || Math.abs(distance) < 1) {
    carousel.scrollLeft = start + distance;
    updateHomeCards();
    return;
  }

  // Measure in card intervals, including the responsive gap and partial steps.
  const step = homePeriod / projects.length;
  duration ??= millisecondsPerWork * Math.abs(distance) / step;
  let startTime;
  function frame(time) {
    startTime ??= time;
    const progress = Math.min(1, (time - startTime) / duration);
    // Short acceleration and braking with uniform travel in between.
    const ramp = 0.15;
    const edge = Math.min(progress, 1 - progress);
    const easedEdge = (edge < ramp ? edge * edge / (2 * ramp) : edge - ramp / 2) / (1 - ramp);
    const ease = progress < 0.5 ? easedEdge : 1 - easedEdge;
    carousel.scrollLeft = start + distance * ease;
    if (progress < 1) {
      homeAnimationFrame = requestAnimationFrame(frame);
    } else {
      homeAnimationFrame = undefined;
      updateHomeCards();
    }
  }
  homeAnimationFrame = requestAnimationFrame(frame);
}

function updateHomeCards() {
  if (home.hidden || homeEffectFrame) return;
  homeEffectFrame = requestAnimationFrame(() => {
    homeEffectFrame = undefined;
    if (home.hidden) return;
    const viewport = carousel.getBoundingClientRect();
    const period = homeCards[0].getBoundingClientRect().left - carouselCards[0].getBoundingClientRect().left;
    if (period !== homePeriod) {
      carousel.scrollLeft = homePeriod ? carousel.scrollLeft * period / homePeriod : period;
      homePeriod = period;
      inactiveCards.clear();
    }

    const offset = carousel.scrollLeft;
    if (!homeAnimationFrame && (offset < period * .75 || offset > period * 2.25)) {
      // Move into an identical copy of the sequence before reaching a physical edge.
      carousel.scrollLeft = period + offset % period;
    }

    const focusCenter = viewport.left + viewport.width / 2;
    const cardWidth = homeCards[0].offsetWidth;
    const effectDistance = cardWidth * .8;
    const step = period / homeCards.length;
    const first = carouselCards[0].getBoundingClientRect();
    const centerIndex = (focusCenter - first.left - first.width / 2) / step;
    const nearest = Math.round(centerIndex);
    const position = Math.abs(centerIndex - nearest) * step < 1 ? nearest : centerIndex;
    // All covers inherit the same half-turn for each step of the carousel.
    const turn = (position - Math.floor(position)) * 0.5;
    homeCovers.style.setProperty("--turn", turn + "turn");
    homeCovers.style.setProperty("--face", turn > 0.25 ? -1 : 1);
    const nextCenter = nearest;
    if (nextCenter !== centeredHomeCard) {
      carouselCards[centeredHomeCard].classList.remove("is-centered");
      centeredHomeCard = nextCenter;
    }
    carouselCards[centeredHomeCard].classList.add("is-centered");
    updateShadow();
    carouselCards.forEach((card, index) => {
      const progress = Math.min(1, Math.abs(index - position));
      const distance = progress * step;
      const outside = progress === 1;
      if (outside && inactiveCards.has(card)) return;
      if (outside) inactiveCards.add(card);
      else inactiveCards.delete(card);
      const proximity = Math.max(0, 1 - distance / effectDistance);
      const focus = proximity * proximity * (3 - 2 * proximity);
      const scale = 0.72 + (1.15 - 0.72) * focus;
      card.style.setProperty("--cover-scale", scale);
      card.style.zIndex = Math.round(focus * 1000);
    });

    // Manual scrolling and interrupted animations can end between two works.
    clearTimeout(settleTimer);
    if (position !== nearest && !homeAnimationFrame && !touchingCarousel && !document.hidden) {
      settleTimer = setTimeout(() => animateHomeTo(nearest, 280), 140);
    }

    clearTimeout(captionTimer);
    const aligned = position === nearest && !homeAnimationFrame;
    if (!aligned) {
      homeCaption.hidden = true;
    } else {
      const project = projects[projectAt(nearest)];
      // Avoid flashing intermediate titles during a long swipe.
      captionTimer = setTimeout(() => {
        homeCaption.textContent = project.name;
        homeCaption.href = project.href;
        homeCaption.hidden = false;
      }, 60);
    }

    const dot = homeNumbers[projectAt(centeredHomeCard)];
    if (dot !== activeHomeDot) {
      activeHomeDot?.removeAttribute("aria-current");
      dot.setAttribute("aria-current", "true");
      activeHomeDot = dot;
    }
  });
}

carousel.addEventListener("scroll", updateHomeCards, { passive: true });
carousel.addEventListener("touchstart", () => {
  touchingCarousel = true;
  stopHomeAnimation();
}, { passive: true });
function endCarouselTouch(event) {
  touchingCarousel = event.touches.length > 0;
  updateHomeCards();
}
carousel.addEventListener("touchend", endCarouselTouch);
carousel.addEventListener("touchcancel", endCarouselTouch);

function interruptHomeAnimation() {
  stopHomeAnimation();
  updateHomeCards();
}
document.addEventListener("pointerdown", interruptHomeAnimation, { passive: true });
document.addEventListener("visibilitychange", interruptHomeAnimation);
reducedMotion.addEventListener("change", interruptHomeAnimation);
window.addEventListener("resize", interruptHomeAnimation);

function workImage({title, source}) {
  const image = new Image();
  image.src = source;
  image.alt = title;
  image.draggable = false;
  return image;
}

function selectIndexProject(index) {
  const count = projects.length;
  indexSelection = ((index % count) + count) % count;
  if (renderedIndex === indexSelection) return;
  if (renderedIndex !== undefined) indexLinks[renderedIndex].removeAttribute("aria-current");
  indexLinks[indexSelection].setAttribute("aria-current", "true");
  renderedIndex = indexSelection;

  indexPreview.replaceChildren(workImage(projects[indexSelection]));
}

function prepareIndexAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  indexAudio ??= new Audio();
  if (indexAudio.state === "suspended") indexAudio.resume().catch(() => {});
}

document.addEventListener("click", prepareIndexAudio, { once: true });
document.addEventListener("keydown", prepareIndexAudio, { once: true });

function scrollIndex(steps) {
  const previousSelection = indexSelection;
  selectIndexProject(indexSelection + steps);
  if (indexSelection === previousSelection || indexAudio?.state !== "running") return;

  const sampleRate = indexAudio.sampleRate;
  const sampleCount = Math.round(sampleRate * 0.012);
  const buffer = indexAudio.createBuffer(1, sampleCount, sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const decay = (1 - i / sampleCount) ** 3;
    samples[i] = (Math.random() * 2 - 1) * decay;
  }

  const click = indexAudio.createBufferSource();
  const filter = indexAudio.createBiquadFilter();
  const volume = indexAudio.createGain();
  click.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 2600;
  filter.Q.value = 1.2;
  volume.gain.value = 0.5;
  click.connect(filter).connect(volume).connect(indexAudio.destination);
  click.start();
}

const projectRing = document.querySelector(".project-ring");
const ringLinks = projects.map((project, index) => {
  const link = document.createElement("a");
  link.href = project.href;
  link.title = project.title;
  link.setAttribute("aria-label", project.title);
  const angle = 2 * Math.PI * index / projects.length;
  link.style.left = `${50 + 50 * Math.sin(angle)}%`;
  link.style.top = `${50 - 50 * Math.cos(angle)}%`;
  projectRing.append(link);
  return link;
});

function updateView() {
  const { hash } = location;
  const projectIndex = projects.findIndex(({href}) => href === hash);
  const project = projects[projectIndex];
  const info = hash === "#index" || hash === "#about";
  gallery.replaceChildren();
  document.body.classList.toggle("home-mode", !project && !info);
  document.body.classList.toggle("project-mode", Boolean(project));
  document.body.classList.toggle("info-mode", info);
  document.querySelector("header").hidden = home.hidden = Boolean(project) || info;
  projectView.hidden = !project;
  infoView.hidden = hash !== "#about";
  indexView.hidden = hash !== "#index";

  if (project) {
    projectTitle.textContent = project.name;
    gallery.append(workImage(project));
    ringLinks.forEach((link, index) => {
      if (index === projectIndex) {
        link.setAttribute("aria-current", "page");
        link.textContent = project.numeral;
      } else if (!link.firstElementChild) {
        link.removeAttribute("aria-current");
        link.replaceChildren(workImage(projects[index]));
      }
    });
  } else if (hash === "#index") {
    selectIndexProject(indexSelection);
  }

  window.scrollTo(0, 0);
  updateHomeCards();
  stopHomeAnimation();
}

function projectAt(index) {
  const count = projects.length;
  return ((index % count) + count) % count;
}

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!indexView.hidden) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    selectIndexProject(indexSelection + (event.key === "ArrowDown" ? 1 : -1));
    if (indexList.contains(document.activeElement)) indexLinks[indexSelection].focus();
    return;
  }
  if (!home.hidden) {
    const directions = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    if (!event.repeat && !homeAnimationFrame) animateHomeTo(centeredHomeCard + direction);
    return;
  }
});

let wheelDistance = 0;
let lastWheelTime = -Infinity;

document.addEventListener("wheel", event => {
  if (event.ctrlKey) return;
  const inIndex = !indexView.hidden;
  const inHome = !home.hidden;
  if (!inIndex && !inHome) return;
  const { deltaMode } = event;
  const vertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
  const delta = vertical ? event.deltaY : event.deltaX;
  if (!delta) return;

  if (inHome) {
    interruptHomeAnimation();
    if (!vertical && carousel.contains(event.target)) return;
    if (event.cancelable) event.preventDefault();
    carousel.scrollLeft += delta * (deltaMode === 1 ? 24 : deltaMode === 2 ? carousel.clientWidth : 1);
    return;
  }

  if (!vertical) return;
  if (mobileProject.matches && !indexPreview.contains(event.target) &&
      document.documentElement.scrollHeight > document.documentElement.clientHeight) return;
  if (event.cancelable) event.preventDefault();

  const distance = delta * (deltaMode === 1 ? 24 : deltaMode === 2 ? innerHeight : 1);
  if (event.timeStamp - lastWheelTime > 180 || wheelDistance * distance < 0) {
    wheelDistance = 0;
  }
  lastWheelTime = event.timeStamp;
  wheelDistance += distance;

  const pixelsPerProject = 72;
  const steps = Math.trunc(wheelDistance / pixelsPerProject);
  if (!steps) return;
  wheelDistance -= steps * pixelsPerProject;
  scrollIndex(steps);
}, { passive: false });

let indexTouchY;
indexPreview.addEventListener("touchstart", event => {
  indexTouchY = event.touches.length === 1 ? event.touches[0].clientY : undefined;
}, { passive: true });

indexPreview.addEventListener("touchend", event => {
  if (indexTouchY === undefined) return;
  const delta = indexTouchY - event.changedTouches[0].clientY;
  indexTouchY = undefined;
  if (Math.abs(delta) > 30) scrollIndex(Math.sign(delta));
}, { passive: true });

indexPreview.addEventListener("touchcancel", () => { indexTouchY = undefined; });

const language = document.querySelector("#language");
let russian = localStorage.getItem("natasha-novikova-language") !== "en";

function updateLanguage() {
  document.documentElement.lang = russian ? "ru" : "en";
  const artistName = russian ? "Наташа Новикова" : "Natasha Novikova";
  document.title = artistName + (russian ? " — Портфолио" : " — Portfolio");
  document.querySelector("#name").textContent = artistName;
  document.querySelector("#bio").textContent = russian
    ? "Я молодая современная художница из Москвы. Пишу людей яркими красками. Мне нравится, как один жест или наклон головы может рассказать о человеке целую историю."
    : "I’m a young contemporary artist from Moscow. I paint people in bold colors. I love how a single gesture or the tilt of a head can tell a whole story.";
  aboutCopy.textContent = artistName + (russian ? " — художница." : " is an artist.");
  document.querySelector("#nav-index").textContent = russian ? "Проекты" : "Index";
  indexView.setAttribute("aria-label", russian ? "Проекты" : "Index");
  document.querySelector("#nav-about").textContent = russian ? "Об авторе" : "About";
  document.querySelectorAll(".back-to-main").forEach(link => {
    link.textContent = russian ? "На главную" : "Back to main";
  });
  gallery.setAttribute("aria-label", russian ? "Изображения проекта" : "Project images");
  document.querySelector("footer nav").setAttribute("aria-label", russian ? "Портфолио" : "Portfolio");
  projectRing.setAttribute("aria-label", russian ? "Работы" : "Works");
  homeIndicators.setAttribute("aria-label", russian ? "Проекты" : "Projects");
  language.textContent = russian ? "En" : "Ru";
  language.setAttribute("aria-label", russian ? "Switch to English" : "Switch to Russian");
}

language.addEventListener("click", () => {
  russian = !russian;
  localStorage.setItem("natasha-novikova-language", russian ? "ru" : "en");
  updateLanguage();
});

updateLanguage();
updateView();
window.addEventListener("hashchange", updateView);
