(() => {
  "use strict";

  const body = document.body;
  const header = document.getElementById("site-header");
  const menuButton = document.getElementById("menu-button");
  const navigation = document.getElementById("site-nav");
  const storyButton = document.getElementById("story-toggle");
  const fullStory = document.getElementById("full-story");
  const currentYear = document.getElementById("current-year");
  const weeklySchedule = document.getElementById("weekly-schedule");
  const fallSeasons = document.getElementById("fall-seasons");
  const fallSeasonsEmpty = document.getElementById("fall-seasons-empty");
  const fallLeaguesSection = document.getElementById("fall-leagues-section");
  const fallLeagueList = document.getElementById("fall-league-list");
  const currentStandingsSection = document.getElementById("current-standings-section");
  const currentStandingsList = document.getElementById("current-standings-list");
  const scheduleFeaturedSection = document.getElementById("schedule-featured-events");
  const scheduleFeaturedList = document.getElementById("schedule-featured-events-list");
  const pastTournamentEvents = document.getElementById("past-tournament-events");
  const homeFeaturedSection = document.getElementById("home-featured-events");
  const homeFeaturedList = document.getElementById("home-featured-events-list");
  const homeHighlightsSection = document.getElementById("home-community-highlights");
  const homeHighlightsList = document.getElementById("home-community-highlights-list");

  const calendarIconSvg = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <rect x="3" y="5" width="18" height="16" rx="2"></rect>
      <path d="M16 3v4M8 3v4M3 10h18"></path>
    </svg>
  `;

  const standingsIconSvg = `
    <svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path>
    </svg>
  `;

  function slugify(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function createExternalLink(className, href, label) {
    const link = document.createElement("a");

    link.className = className;
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;

    return link;
  }

  function appendTextElement(parent, tagName, text) {
    const element = document.createElement(tagName);
    element.textContent = text;
    parent.appendChild(element);

    return element;
  }

  function parseLocalIsoDate(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");

    if (!match) {
      return null;
    }

    return new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3])
    );
  }

  function getNextLeagueSessionDate(event, today = new Date()) {
    const localToday = getNewYorkCalendarDate(today);
    const explicitSessionDates = (event.sessionDates || [])
      .map(parseLocalIsoDate)
      .filter(Boolean)
      .sort((a, b) => a - b);

    if (explicitSessionDates.length > 0) {
      return explicitSessionDates.find((date) => date >= localToday) ||
        (event.retainFinalSessionUntilManualRemoval
          ? explicitSessionDates[explicitSessionDates.length - 1]
          : null);
    }

    const startDate = parseLocalIsoDate(event.startDate);
    const endDate = parseLocalIsoDate(event.endDate);

    if (!startDate || !endDate) {
      return null;
    }

    const noPlayDates = new Set(event.noPlayDates || []);
    const sessionDate = new Date(startDate);

    while (
      sessionDate <= endDate &&
      (sessionDate < localToday || noPlayDates.has(toLocalIsoDate(sessionDate)))
    ) {
      sessionDate.setDate(sessionDate.getDate() + 7);
    }

    if (sessionDate <= endDate) {
      return sessionDate;
    }

    if (event.retainFinalSessionUntilManualRemoval) {
      const finalSessionDate = new Date(endDate);

      while (
        finalSessionDate >= startDate &&
        noPlayDates.has(toLocalIsoDate(finalSessionDate))
      ) {
        finalSessionDate.setDate(finalSessionDate.getDate() - 7);
      }

      return finalSessionDate >= startDate ? finalSessionDate : null;
    }

    return null;
  }

  function getNewYorkCalendarDate(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "numeric",
      day: "numeric"
    }).formatToParts(date);
    const values = Object.fromEntries(
      parts.filter(part => part.type !== "literal")
        .map(part => [part.type, Number(part.value)])
    );

    return new Date(values.year, values.month - 1, values.day);
  }

  function toLocalIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function getUpcomingEventDate(event) {
    if (event.type === "league" || event.sessionDates?.length) {
      return getNextLeagueSessionDate(event);
    }

    return [event.weekly?.isoDate, event.eventDate]
      .map(parseLocalIsoDate)
      .find(Boolean) || null;
  }

  function getFeaturedDate(event) {
    return parseLocalIsoDate(
      event.type === "league" ? event.startDate : event.eventDate
    );
  }

  function formatEventDate(date) {
    return new Intl.DateTimeFormat(undefined, {
      month: "long",
      day: "numeric"
    }).format(date);
  }

  function createActionLink(className, href, label) {
    if (href.startsWith("mailto:")) {
      const link = document.createElement("a");
      link.className = className;
      link.href = href;
      link.textContent = label;
      return link;
    }

    return createExternalLink(className, href, label);
  }

  function getRegistrationAction(event) {
    if (
      event.type === "league" &&
      event.actionType === "registration" &&
      event.registrationUrl
    ) {
      return {
        href: event.registrationUrl,
        label: event.registrationLabel || event.seasonRegistrationLabel
      };
    }

    if (
      event.actionType === "dropIn" &&
      event.dropInEmail
    ) {
      return {
        kind: "dropIn",
        href: `mailto:${event.dropInEmail}`,
        label: `For drop-in options, email: ${event.dropInEmail}`
      };
    }

    if (
      event.type !== "league" &&
      event.registrationOpen &&
      event.registrationUrl
    ) {
      return {
        href: event.registrationUrl,
        label: event.weeklyRegistrationLabel || event.registrationLabel
      };
    }

    return null;
  }

  function createWeeklyEvent(event) {
    const article = document.createElement("article");
    const copy = document.createElement("div");
    const meta = document.createElement("div");
    const action = getRegistrationAction(event);

    article.className = "weekly-event";
    meta.className = "weekly-event-meta";

    appendTextElement(copy, "h3", event.title);
    if (event.dateRange) {
      appendTextElement(copy, "p", event.dateRange);
    }
    const description = event.type === "league"
      ? null
      : event.weekly?.description;

    if (description) {
      appendTextElement(copy, "p", description);
    }
    if (event.scheduleNotice) {
      appendTextElement(copy, "p", event.scheduleNotice);
    }
    appendTextElement(meta, "span", event.time);
    appendTextElement(meta, "span", event.location);
    if (event.rainDate) {
      appendTextElement(meta, "span", event.rainDate);
    }
    if (event.cost) {
      appendTextElement(meta, "span", event.cost === "Free Event" ? "Free" : event.cost);
    }

    article.appendChild(copy);
    if (event.schedulePending) {
      article.classList.add("weekly-event--undated");
    } else {
      article.appendChild(meta);
    }

    if (action?.kind === "dropIn") {
      const dropInHelper = createDropInHelper(event.dropInEmail);
      dropInHelper.classList.add("weekly-event-action");
      article.appendChild(dropInHelper);
    } else if (action?.href && action.label) {
      article.appendChild(
        createActionLink(
          "button button-outline weekly-event-action",
          action.href,
          action.label
        )
      );
    } else if (!event.schedulePending) {
      const emptyAction = document.createElement("span");
      emptyAction.className = "weekly-event-action";
      emptyAction.setAttribute("aria-hidden", "true");
      article.appendChild(emptyAction);
    }

    return article;
  }

  function renderWeeklySchedule(events) {
    if (!weeklySchedule) {
      return;
    }

    const dayGroups = [];
    const today = getNewYorkCalendarDate();
    const seenEvents = new Set();

    events
      .map((event) => ({
        event,
        date: getUpcomingEventDate(event)
      }))
      .filter(({ event, date }) => {
        if (event.schedulePending) return true;
        if (
          !date ||
          (
            event.weekly?.isoDate === "2026-09-26" &&
            [
              "Beginner & Advanced Beginner Clinics",
              "Intermediate Clinic & Drill Session"
            ].includes(event.title)
          ) ||
          (date < today && !event.retainFinalSessionUntilManualRemoval)
        ) {
          return false;
        }

        const key = [
          date.getTime(),
          event.title,
          event.time,
          event.location
        ].join("|");

        if (seenEvents.has(key)) {
          return false;
        }

        seenEvents.add(key);
        return true;
      })
      .sort((a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity))
      .forEach(({ event, date }) => {
        if (event.schedulePending) {
          dayGroups.push({ key: `undated-${slugify(event.title)}`, undated: true, events: [event] });
          return;
        }
        const day = event.weekly?.day ||
          new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(date);
        const displayDate = formatEventDate(date);
        const key = [
          date.getFullYear(),
          date.getMonth(),
          date.getDate()
        ].join("-");
        const existingGroup =
          dayGroups.find((group) => group.key === key);

        if (existingGroup) {
          existingGroup.events.push(event);
        } else {
          dayGroups.push({
            key,
            day,
            date: displayDate,
            events: [event]
          });
        }
      });

    weeklySchedule.replaceChildren();

    dayGroups.forEach((group) => {
      const section = document.createElement("section");
      const date = document.createElement("div");
      const dayName = document.createElement("strong");
      const dateText = document.createElement("span");
      const eventsContainer = document.createElement("div");
      const headingId = slugify(group.key);

      section.className = "weekly-day";
      section.setAttribute("aria-labelledby", headingId);
      date.className = "weekly-date";
      eventsContainer.className = "weekly-events";
      dayName.id = headingId;
      dayName.textContent = group.day;
      dateText.textContent = group.date;

      date.appendChild(dayName);
      date.appendChild(dateText);

      group.events.forEach((event) => {
        eventsContainer.appendChild(createWeeklyEvent(event));
      });

      if (group.undated) {
        section.classList.add("weekly-day--undated");
        eventsContainer.querySelector("h3").id = headingId;
      } else {
        section.appendChild(date);
      }
      section.appendChild(eventsContainer);
      weeklySchedule.appendChild(section);
    });
  }

  function createDropInHelper(email) {
    const helper = document.createElement("p");
    const link = document.createElement("a");
    helper.className = "drop-in-helper";
    link.href = `mailto:${email}`;
    link.textContent = email;
    helper.append("For drop-in options, email: ");
    helper.appendChild(link);

    return helper;
  }

  function createSeasonCard(event) {
    const article = document.createElement("article");
    const status = document.createElement("span");
    const titleRow = document.createElement("div");
    const icon = document.createElement("span");
    const details = document.createElement("dl");
    const action = document.createElement("div");
    const registrationAction = getRegistrationAction(event);
    const when = `${event.days}, ${event.time}`;

    article.className = "season-card";
    status.className = "season-status";
    titleRow.className = "season-title-row";
    icon.className = "season-icon";
    details.className = "season-details";
    action.className = "season-action";

    status.textContent = event.dateRange;
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = calendarIconSvg;

    titleRow.appendChild(icon);
    appendTextElement(titleRow, "h4", event.title);

    [
      ["When", when],
      ["Location", event.location],
      ["Divisions", event.divisions]
    ].filter(([, description]) => description)
      .forEach(([term, description]) => {
      const row = document.createElement("div");
      appendTextElement(row, "dt", term);
      appendTextElement(row, "dd", description);
      details.appendChild(row);
    });

    if (registrationAction?.kind === "dropIn") {
      action.appendChild(createDropInHelper(event.dropInEmail));
    } else if (registrationAction) {
      action.appendChild(
        createActionLink(
          "button button-outline",
          registrationAction.href,
          registrationAction.label
        )
      );
    }

    article.appendChild(status);
    article.appendChild(titleRow);
    article.appendChild(details);
    article.appendChild(action);

    return article;
  }

  function getFallLeagues(events) {
    return events.filter((event) => (
      event.type === "league" && event.season === "fall"
    )).sort((a, b) => getFeaturedDate(a) - getFeaturedDate(b));
  }

  function renderScheduleSeasons(events) {
    if (!fallSeasons) {
      return;
    }

    const fallEvents = getFallLeagues(events);
    fallSeasons.replaceChildren();

    fallEvents.forEach((event) => {
      fallSeasons.appendChild(createSeasonCard(event));
    });

    if (fallSeasonsEmpty) {
      fallSeasonsEmpty.hidden = fallEvents.length > 0;
    }
  }

  function createTournamentArchiveCard(event, showPhoto = false) {
    const article = document.createElement("article");
    article.className = showPhoto
      ? "featured-event-card tournament-archive-card"
      : "past-tournament-card tournament-archive-card";
    if (showPhoto && event.video) {
      const video = document.createElement("video");
      video.className = "tournament-archive-photo tournament-archive-video";
      video.muted = true;
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      video.setAttribute("loop", "");
      video.setAttribute("autoplay", "");
      video.setAttribute("controls", "");
      video.setAttribute("preload", "auto");
      video.setAttribute("aria-label", event.imageAlt || event.title);
      video.src = event.video;
      article.appendChild(video);
      video.play().catch(() => {});
    } else if (showPhoto && event.image) {
      const image = document.createElement("img");
      image.src = event.image;
      image.alt = event.imageAlt;
      image.className = "tournament-archive-photo";
      image.loading = "lazy";
      article.appendChild(image);
    }
    appendTextElement(article, "h3", event.title);
    const details = appendTextElement(article, "p",
      [event.displayDate, event.location].filter(Boolean).join(" · "));
    details.className = showPhoto ? "featured-event-details" : "tournament-card-details";
    appendTextElement(article, "p", event.summary).className = "tournament-archive-summary";
    appendTextElement(article, "p", event.description).className = "tournament-archive-description";
    const actions = document.createElement("div");
    actions.className = "tournament-archive-actions";
    event.actions.forEach((action) => {
      actions.appendChild(createActionLink("button button-outline", action.href, action.label));
    });
    article.appendChild(actions);
    return article;
  }

  function renderPastTournamentEvents(events) {
    if (!pastTournamentEvents) return;
    pastTournamentEvents.replaceChildren(...events
      .filter((event) => event.pastTournament === true)
      .map((event) => createTournamentArchiveCard(event)));
  }

  function createFeaturedCard(event, home = false) {
    const article = document.createElement("article");
    const details = document.createElement("div");
    const featuredDate = getFeaturedDate(event);
    const dateText = event.schedulePending ? "" : event.type === "league"
      ? event.dateRange
      : (event.weekly?.date || formatEventDate(featuredDate));
    const action = getRegistrationAction(event);

    article.className = "featured-event-card";
    if (event.homeContentHeight) {
      article.classList.add("featured-event-card--content-height");
    }
    if (event.homePrimaryActionTarget) {
      article.classList.add("featured-event-card--primary-target");
    }
    details.className = "featured-event-details";

    if (home && event.homeImage) {
      const image = document.createElement("img");
      image.src = event.homeImage;
      image.alt = event.homeImageAlt;
      image.loading = "lazy";
      image.className = "tournament-archive-photo";
      article.appendChild(image);
    }

    appendTextElement(article, "h3", (home && event.homeTitle) || event.title);
    if (home) {
      const homeDate = parseLocalIsoDate(event.eventDate);
    [homeDate ? new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(homeDate) : dateText, event.time, event.location]
        .filter(Boolean)
        .forEach((text) => appendTextElement(details, "span", text));
      article.appendChild(details);
      if (event.homeDescription) {
        appendTextElement(article, "p", event.homeDescription).className = "featured-event-description";
      }
      if (action) {
        const actions = document.createElement("div");
        actions.className = "featured-event-actions";
        actions.appendChild(
          createActionLink("button featured-event-primary", action.href, action.label)
        );
        article.appendChild(actions);
      }
      return article;
    }

    const detailLines = event.featuredDetails || (event.featuredVenueFirst
      ? [event.location, dateText, event.time]
      : [dateText, event.time, event.location]);
    detailLines.forEach((text) => appendTextElement(details, "span", text));
    if (event.rainDate) {
      appendTextElement(details, "span", event.rainDate);
    }
    if (event.cost) {
      appendTextElement(details, "span", event.cost);
    }
    if (!event.schedulePending) {
      article.appendChild(details);
    }

    const featuredDescription = event.featuredDescription || event.weekly?.description;
    if (featuredDescription) {
      const description = appendTextElement(
        article,
        "p",
        featuredDescription
      );
      description.className = "featured-event-description";
    }

    if (event.scheduleNotice) {
      const notice = appendTextElement(article, "p", event.scheduleNotice);
      notice.className = "featured-event-description";
    }

    if (event.homeSupportNote) {
      const note = appendTextElement(article, "p", event.homeSupportNote);
      note.className = "featured-event-volunteer-note";
    }

    if (event.homeActions) {
      const actions = document.createElement("div");
      actions.className = "featured-event-actions";
      event.homeActions.forEach((homeAction, index) => {
        actions.appendChild(
          createActionLink(
            homeAction.className,
            homeAction.href,
            homeAction.label
          )
        );
        if (index === 0 && event.homeVolunteerNote) {
          const note = appendTextElement(
            actions,
            "p",
            event.homeVolunteerNote
          );
          note.className = "featured-event-volunteer-note";
        }
      });
      article.appendChild(actions);
    } else if (action?.kind === "dropIn") {
      article.appendChild(createDropInHelper(event.dropInEmail));
    } else if (action) {
      article.appendChild(
        createActionLink("button", action.href, action.label)
      );
    }

    return article;
  }

  function renderFeaturedEvents(events, section, list) {
    if (!section || !list) {
      return;
    }

    const today = new Date();
    const localToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const featuredEvents = events
      .map((event) => ({ event, date: getFeaturedDate(event) }))
      .filter(({ event, date }) => (
        event.featured === true &&
        date &&
        (
          date >= localToday ||
          event.retainFinalSessionUntilManualRemoval
        )
      ))
      .sort((a, b) => a.date - b.date);

    list.replaceChildren();
    featuredEvents.forEach(({ event }) => {
      list.appendChild(createFeaturedCard(event));
    });
    section.hidden = featuredEvents.length === 0;
  }

  function alignHomeFeaturedPrimaryActions() {
    const sourceCard = homeFeaturedList?.querySelector(
      ".featured-event-card--content-height"
    );
    const targetCard = homeFeaturedList?.querySelector(
      ".featured-event-card--primary-target"
    );

    if (!sourceCard || !targetCard || window.innerWidth <= 767) {
      sourceCard?.style.removeProperty("--home-action-alignment-spacer");
      return;
    }

    const sourceButton = sourceCard.querySelector(".button");
    const targetButton = targetCard.querySelector(".button");

    if (!sourceButton || !targetButton) {
      return;
    }

    sourceCard.style.setProperty("--home-action-alignment-spacer", "0px");
    const spacer = sourceButton.getBoundingClientRect().top -
      targetButton.getBoundingClientRect().top;
    sourceCard.style.setProperty(
      "--home-action-alignment-spacer",
      Math.max(0, spacer + 10) + "px"
    );
  }

  function renderHomeFeaturedEvents(events) {
    if (!homeFeaturedSection || !homeFeaturedList) {
      return;
    }

  const homeEvents = events
  .filter((event) => event.showOnHome === true &&
    (!event.homeDisplayUntil || Date.now() < Date.parse(event.homeDisplayUntil)))
  .sort((a, b) => (a.homeOrder ?? 999) - (b.homeOrder ?? 999));

    const featuredEvents = homeEvents.filter((event) => !event.homeRecap && !event.pastTournament);
    const highlights = homeEvents.filter((event) => event.homeRecap || event.pastTournament);
    homeFeaturedList.replaceChildren(...featuredEvents.map((event) => createFeaturedCard(event, true)));
    homeFeaturedSection.hidden = featuredEvents.length === 0;
    if (homeHighlightsSection && homeHighlightsList) {
      homeHighlightsList.replaceChildren(...highlights.map((event) => createTournamentArchiveCard(event, true)));
      homeHighlightsSection.hidden = highlights.length === 0;
    }
    const nextCutoff = Math.min(...homeEvents
      .filter((event) => event.homeDisplayUntil)
      .map((event) => Date.parse(event.homeDisplayUntil)));
    if (Number.isFinite(nextCutoff)) {
      // Cap long waits at one day; recheck when a sleeping tab resumes.
      window.setTimeout(() => renderHomeFeaturedEvents(events),
        Math.min(nextCutoff - Date.now(), 86400000));
    }
    requestAnimationFrame(alignHomeFeaturedPrimaryActions);
    document.fonts?.ready.then(alignHomeFeaturedPrimaryActions);
  }

  function createLeagueRow(event) {
    const article = document.createElement("article");
    const icon = document.createElement("span");
    const scheduleText =
      `${event.dateRange} · ${event.days}, ${event.time}`;
    const action = getRegistrationAction(event);

    article.className = "league-row";
    if (event.divisions) {
      article.style.height = "auto";
      article.style.minHeight = "var(--league-card-height)";
      article.style.paddingBlock = "12px";
    }
    icon.className = "league-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = calendarIconSvg.replace(
      'stroke-width="1.8"',
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
    );

    article.appendChild(icon);
    appendTextElement(article, "h3", event.title);
    appendTextElement(article, "p", scheduleText);
    const location = appendTextElement(article, "p", event.location);

    if (event.divisions) {
      location.appendChild(document.createElement("br"));
      location.append(event.divisions);
    }

    if (action?.kind === "dropIn") {
      article.appendChild(createDropInHelper(event.dropInEmail));
    } else if (action) {
      article.appendChild(
        createActionLink(
          "button button-outline",
          action.href,
          action.label
        )
      );
    }

    return article;
  }

  function renderLadderLeagues(events) {
    if (!fallLeaguesSection || !fallLeagueList) {
      return;
    }

    const fallEvents = getFallLeagues(events);
    fallLeagueList.replaceChildren();

    fallEvents.forEach((event) => {
      fallLeagueList.appendChild(createLeagueRow(event));
    });

    fallLeaguesSection.hidden = fallEvents.length === 0;
  }

  function createStandingsLink(event) {
    const link = document.createElement("a");
    const icon = document.createElement("span");
    const arrow = document.createElement("span");

    link.href = event.url;
    icon.className = "standings-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = standingsIconSvg;
    arrow.className = "standings-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";

    link.appendChild(icon);
    link.append(event.label);
    link.appendChild(arrow);

    return link;
  }

  function renderCurrentStandings(events) {
    if (!currentStandingsList) {
      return;
    }

    const standingsEvent = events.find((event) => (
        event.type === "standings" &&
        Array.isArray(event.standings)
      ));
    const standings = standingsEvent
      ? standingsEvent.standings.filter((standing) => standing.label && standing.url)
      : [];

    currentStandingsList.replaceChildren();

    standings.forEach((standing) => {
      currentStandingsList.appendChild(createStandingsLink(standing));
    });

    if (currentStandingsSection) {
      currentStandingsSection.hidden = standings.length === 0;
    }
  }

  async function loadScheduleEvents() {
    if (
      !weeklySchedule &&
      !fallSeasons &&
      !fallLeagueList &&
      !currentStandingsList &&
      !scheduleFeaturedList &&
      !homeFeaturedList &&
      !pastTournamentEvents
    ) {
      return;
    }

    try {
      const options = weeklySchedule || fallLeagueList ? { cache: "no-cache" } : undefined;
      const response = await fetch("events.json", options);

      if (!response.ok) {
        throw new Error("Could not load events.json");
      }

      const events = await response.json();

      renderPastTournamentEvents(events);
      renderWeeklySchedule(events);
      renderFeaturedEvents(
        events.filter((event) => !(
          event.location === "Rock Creek Tennis Center" &&
          [
            "Intermediate Bootcamp (3.0–3.3)",
            "High Intermediate Bootcamp (3.4–3.7)"
          ].includes(event.title)
        )),
        scheduleFeaturedSection,
        scheduleFeaturedList
      );
      renderHomeFeaturedEvents(events);
      renderScheduleSeasons(events);
      renderLadderLeagues(events);
      renderCurrentStandings(events);
    } catch (error) {
      console.error("Error loading events.json:", error);
    }
  }

  function updateHeader() {
    if (!header) {
      return;
    }

    header.classList.toggle(
      "scrolled",
      window.scrollY > 20
    );
  }

  function openMenu() {
    if (!menuButton || !navigation) {
      return;
    }

    menuButton.classList.add("active");
    navigation.classList.add("is-open");
    body.classList.add("menu-open");

    menuButton.setAttribute(
      "aria-expanded",
      "true"
    );

    menuButton.setAttribute(
      "aria-label",
      "Close navigation"
    );
  }

  function closeMenu() {
    if (!menuButton || !navigation) {
      return;
    }

    menuButton.classList.remove("active");
    navigation.classList.remove("is-open");
    body.classList.remove("menu-open");

    menuButton.setAttribute(
      "aria-expanded",
      "false"
    );

    menuButton.setAttribute(
      "aria-label",
      "Open navigation"
    );
  }

  function toggleMenu() {
    if (!navigation) {
      return;
    }

    const menuIsOpen =
      navigation.classList.contains("is-open");

    if (menuIsOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  updateHeader();

  window.addEventListener(
    "scroll",
    updateHeader,
    {
      passive: true
    }
  );

  if (menuButton && navigation) {

    menuButton.addEventListener(
      "click",
      toggleMenu
    );

    navigation
      .querySelectorAll("a")
      .forEach((link) => {

        link.addEventListener(
          "click",
          closeMenu
        );

      });

  }

  document.addEventListener(
    "keydown",
    (event) => {

      if (event.key === "Escape") {
        closeMenu();
      }

    }
  );

  window.addEventListener(
    "resize",
    () => {

     if (window.innerWidth > 1080) {
        closeMenu();
      }

      alignHomeFeaturedPrimaryActions();

    }
  );

  if (storyButton && fullStory) {

    storyButton.addEventListener(
      "click",
      () => {

        const storyIsHidden =
          fullStory.hasAttribute("hidden");

        if (storyIsHidden) {

          fullStory.removeAttribute("hidden");

          storyButton.setAttribute(
            "aria-expanded",
            "true"
          );

          storyButton.innerHTML = `
            Close the full story
            <span aria-hidden="true">↑</span>
          `;

        } else {

          fullStory.setAttribute(
            "hidden",
            ""
          );

          storyButton.setAttribute(
            "aria-expanded",
            "false"
          );

          storyButton.innerHTML = `
            Read the full story
            <span aria-hidden="true">→</span>
          `;

        }

      }
    );

  }

  const revealElements =
    document.querySelectorAll(".reveal");

  const reducedMotion =
    window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

  if (
    reducedMotion ||
    !("IntersectionObserver" in window)
  ) {

    revealElements.forEach(
      (element) => {
        element.classList.add("visible");
      }
    );

  } else {

    const revealObserver =
      new IntersectionObserver(
        (entries, observer) => {

          entries.forEach(
            (entry) => {

              if (entry.isIntersecting) {

                entry.target.classList.add(
                  "visible"
                );

                observer.unobserve(
                  entry.target
                );

              }

            }
          );

        },
        {
          threshold: 0.12,
          rootMargin: "0px 0px -40px 0px"
        }
      );

    revealElements.forEach(
      (element) => {
        revealObserver.observe(element);
      }
    );

  }

  const counters =
    document.querySelectorAll(".counter");

  function animateCounter(element) {

    const target =
      Number(element.dataset.target || 0);

    const suffix =
      element.dataset.suffix || "";

    const duration = 1300;
    const startTime = performance.now();

    function updateCounter(currentTime) {

      const elapsed =
        currentTime - startTime;

      const progress =
        Math.min(elapsed / duration, 1);

      const easedProgress =
        1 - Math.pow(1 - progress, 3);

      const currentValue =
        Math.round(target * easedProgress);

      element.textContent =
        currentValue.toLocaleString() + suffix;

      if (progress < 1) {
        window.requestAnimationFrame(
          updateCounter
        );
      }

    }

    window.requestAnimationFrame(
      updateCounter
    );
  }

  if (
    counters.length > 0 &&
    "IntersectionObserver" in window
  ) {

    const counterObserver =
      new IntersectionObserver(
        (entries, observer) => {

          entries.forEach(
            (entry) => {

              if (entry.isIntersecting) {

                animateCounter(entry.target);

                observer.unobserve(
                  entry.target
                );

              }

            }
          );

        },
        {
          threshold: 0.5
        }
      );

    counters.forEach(
      (counter) => {
        counterObserver.observe(counter);
      }
    );

  } else {

    counters.forEach(
      (counter) => {
        animateCounter(counter);
      }
    );

  }

  if (currentYear) {

    currentYear.textContent =
      new Date().getFullYear();

  }

  loadScheduleEvents();

})();
