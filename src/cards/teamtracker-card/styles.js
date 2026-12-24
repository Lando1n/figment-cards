import { css } from "lit";

export const cardStyles = css`
:host { display: block; height: 100%; }
ha-card {
  display: block;
  height: 100%;
  overflow: hidden;
  border-radius: var(--ha-card-border-radius, 16px);
  background: var(--ha-card-background, var(--card-background-color, #fff));
}

.card {
  position: relative;
  overflow: hidden;
  padding: 16px 16px 14px;
  box-sizing: border-box;
  height: 100%;
  color: var(--primary-text-color, #212121);
  background:
    radial-gradient(ellipse 55% 70% at 18% 35%, color-mix(in srgb, var(--team-accent, transparent) 12%, transparent), transparent 70%),
    radial-gradient(ellipse 55% 70% at 82% 35%, color-mix(in srgb, var(--opponent-accent, transparent) 12%, transparent), transparent 70%),
    linear-gradient(135deg,
      color-mix(in srgb, var(--primary-text-color, #212121) 2%, var(--ha-card-background, var(--card-background-color, #fff))),
      var(--ha-card-background, var(--card-background-color, #fff)) 45%,
      color-mix(in srgb, var(--primary-text-color, #212121) 2%, var(--ha-card-background, var(--card-background-color, #fff)))
    );
}

/* Hide legacy watermark logos (kept in DOM for compatibility) */
.team-bg, .opponent-bg { display: none; }

.title {
  text-align: center;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--secondary-text-color, #6b7280);
  margin-bottom: 10px;
  min-height: 0;
}
.title:empty { display: none; margin: 0; }

.card-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  text-align: center;
  position: relative;
  z-index: 1;
  gap: 8px;
}

.team {
  text-align: center;
  width: 34%;
  min-width: 0;
}
.team img.logo, .logo {
  max-width: 92px;
  max-height: 92px;
  width: auto;
  height: auto;
  object-fit: contain;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.08));
}
.name {
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.2;
  margin-top: 6px;
  color: var(--primary-text-color, #212121);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rank {
  display: var(--rank-display, inline);
  font-size: 0.78em;
  color: var(--secondary-text-color, #6b7280);
  font-weight: 500;
  margin-right: 2px;
}
.record {
  font-size: 0.82rem;
  color: var(--secondary-text-color, #6b7280);
  margin-top: 3px;
  min-height: 1.1em;
}

.score {
  font-size: var(--score_size, 3em);
  opacity: var(--score_opacity, 1);
  text-align: center;
  line-height: 1;
  font-weight: 700;
  color: var(--primary-text-color, #1f2d3a);
  font-variant-numeric: tabular-nums;
  min-width: 0.9em;
}
.divider {
  font-size: 1.4rem;
  text-align: center;
  margin: 0 2px;
  color: var(--secondary-text-color, #9aa5af);
  opacity: 0.6;
  align-self: center;
}

.possession {
  opacity: var(--possession-opacity, 1);
  font-size: 1.6rem;
  line-height: 1;
  text-align: center;
  color: var(--secondary-text-color, #6b7280);
  width: 14px;
  flex: 0 0 14px;
}

.left-clickable, .right-clickable, .bottom-clickable {
  text-decoration: none;
  color: inherit;
  display: block;
}
.disabled { pointer-events: none; cursor: default; }

.timeouts-wrapper {
  margin: 8px auto 0;
  width: 72%;
  max-width: 90px;
  display: var(--timeouts-display, flex);
  justify-content: center;
  gap: 5px;
  min-height: 0;
}
.timeout {
  height: 5px;
  border-radius: 999px;
  background-color: var(--timeout-color, #9aa5af);
  border: var(--timeout-border, 0px) solid var(--timeout-border-color, transparent);
  width: 28%;
  display: inline-block;
  margin: 0;
  position: relative;
  opacity: var(--timeout-opacity, 0.2);
  transition: opacity 0.2s ease;
}

.bases { display: var(--bases-display, inherit); font-size: 2.2em; text-align: center; font-weight: 900; line-height: 0.9; color: var(--secondary-text-color, #6b7280); }
.on-base { opacity: var(--on-base-opacity, 1); display: inline-block; }
.pitcher { opacity: 0.0; display: inline-block; }
.outs { display: var(--outs-display, inherit); text-align: center; font-size: 0.85rem; color: var(--secondary-text-color, #6b7280); margin-top: 2px; }

.line {
  height: 1px;
  background-color: var(--divider-color, rgba(128,128,128,0.15));
  margin: 10px 0;
}

.in-row1 { font-size: 0.92rem; min-height: 1em; margin: 4px 0 2px; }
.in-row2 { font-size: 0.85rem; min-height: 1em; margin: 4px 0 2px; color: var(--secondary-text-color, #6b7280); }
.in-row1, .in-row2 { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.venue, .location { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.down-distance, .network { text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.network { color: var(--secondary-text-color, #6b7280); }

.play-clock {
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  margin: 10px auto 4px;
  padding: 5px 12px;
  width: fit-content;
  max-width: 100%;
  border-radius: 999px;
  background: color-mix(in srgb, var(--primary-text-color, #212121) 5%, transparent);
  color: var(--primary-text-color, #212121);
  min-height: 0;
}
.play-clock:empty { display: none; }

.last-play { font-size: 0.85rem; width: 100%; white-space: nowrap; overflow: hidden; box-sizing: border-box; color: var(--secondary-text-color, #6b7280); }
.last-play p { animation : slide var(--last-play-speed, 18s) linear infinite; display: inline-block; padding-left: 100%; margin: 2px 0 4px; }
@keyframes slide { 0%   { transform: translate(0, 0); } 100% { transform: translate(-100%, 0); } }

.bar-wrapper { display: var(--bar-display, inherit); margin-top: 6px; }
.bar-text { text-align: center; font-size: 0.78rem; color: var(--secondary-text-color, #6b7280); margin-bottom: 4px; }
.bar-flex { width: 100%; display: flex; justify-content: center; margin-top: 2px; }
.bar-right { width: var(--bar-length, 0); background-color: var(--bar-color, red); height: 0.55em; border-radius: 0 999px 999px 0; border: var(--bar-border, 0px) solid var(--bar-border-color, transparent); border-left: 0; transition: all 1s ease-out; min-width: 0; }
.bar-left { width: var(--bar-length, 0); background-color: var(--bar-color, blue); height: 0.55em; border-radius: 999px 0 0 999px; border: var(--bar-border, 0px) solid var(--bar-border-color, transparent); border-right: 0; transition: all 1s ease-out; min-width: 0; }
.bar { display: flex; align-items: center; gap: 6px; }
.bar1-label { flex: 0 0 auto; font-size: 0.75rem; color: var(--secondary-text-color, #6b7280); min-width: 28px; padding: 0; margin-top: 0; }
.bar2-label { flex: 0 0 auto; font-size: 0.75rem; color: var(--secondary-text-color, #6b7280); min-width: 28px; text-align: right; padding: 0; margin-top: 0; }

.in-series-info { display: var(--series-summary-display, none); font-size: 0.85rem; text-align: center; margin: 6px 0 2px; color: var(--secondary-text-color, #6b7280); }

.gameday { font-size: 1rem; font-weight: 600; height: auto; color: var(--primary-text-color, #212121); }
.gamedate { font-size: 0.9rem; height: auto; color: var(--secondary-text-color, #6b7280); margin-top: 4px; }
.gametime { font-size: 1rem; height: auto; color: var(--secondary-text-color, #6b7280); margin-top: 2px; font-weight: 500; }
.pre-row1 { font-weight: 500; font-size: 0.95rem; min-height: 1em; margin: 4px 0 2px; }
.pre-row1, .pre-row2, .pre-row3 { display: flex; justify-content: space-between; align-items: center; margin: 2px 0; gap: 8px; font-size: 0.85rem; }
.pre-row2, .pre-row3 { color: var(--secondary-text-color, #6b7280); }
.pre-series-info { display: var(--series-summary-display, none); font-size: 0.85rem; text-align: center; margin: 6px 0 2px; color: var(--secondary-text-color, #6b7280); }

.post-row1 { font-size: 0.95rem; font-weight: 600; text-align: center; color: var(--secondary-text-color, #6b7280); margin-top: 4px; }
.post-series-info { display: var(--series-summary-display, none); font-size: 0.85rem; text-align: center; margin: 4px 0; color: var(--secondary-text-color, #6b7280); }

.notFound1 { font-size: 1.2em; line-height: 1.2em; text-align: center; width: 100%; margin-bottom: 4px; }
.notFound2 { font-size: 1.1em; line-height: 1.2em; text-align: center; width: 100%; margin-bottom: 4px; color: var(--secondary-text-color, #6b7280); }
.notFoundLeague { color: var(--secondary-text-color, #6b7280); margin-top: 4px; font-size: 0.9rem; }

.bye { font-size: 1.4em; text-align: center; width: 50%; color: var(--secondary-text-color, #6b7280); font-weight: 600; }

/* ---------- Compact / 1-row adaptive layout ---------- */
.card.compact {
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.card.compact .title { display: none; }
.card.compact .card-content { gap: 6px; }
.card.compact .team { width: 28%; display: flex; align-items: center; justify-content: flex-start; gap: 8px; text-align: left; }
.card.compact .team:last-child { justify-content: flex-end; text-align: right; }
.card.compact .left-clickable, .card.compact .right-clickable { display: flex; align-items: center; gap: 8px; }
.card.compact .team:last-child .right-clickable { flex-direction: row-reverse; }
.card.compact .logo { max-width: 44px; max-height: 44px; flex: 0 0 auto; }
.card.compact .name { font-size: 0.95rem; margin-top: 0; }
.card.compact .record { display: none; }
.card.compact .timeouts-wrapper { display: none !important; }
.card.compact .score { font-size: 1.9rem !important; }
.card.compact .divider { font-size: 1rem; }
.card.compact .possession { font-size: 1rem; width: 10px; flex-basis: 10px; }
.card.compact .play-clock {
  font-size: 0.72rem;
  padding: 3px 8px;
  margin: 0;
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
}
.card.compact .line,
.card.compact .in-row1,
.card.compact .in-row2,
.card.compact .last-play,
.card.compact .bar-wrapper,
.card.compact .in-series-info,
.card.compact .pre-row1,
.card.compact .pre-row2,
.card.compact .pre-row3,
.card.compact .pre-series-info,
.card.compact .post-series-info,
.card.compact .bases,
.card.compact .outs { display: none !important; }
.card.compact .post-row1 { font-size: 0.72rem; margin: 0; position: absolute; top: 8px; left: 50%; transform: translateX(-50%); white-space: nowrap; }
.card.compact .gameday { display: none; }
.card.compact .gamedate { display: none; }
.card.compact .gametime { font-size: 0.85rem; margin-top: 0; }
.card.compact .gamewrapper { min-width: 72px; }
.card.compact .bye { font-size: 1rem; }
`;
