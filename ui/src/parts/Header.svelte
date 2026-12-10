
<script lang="ts" module>
  // Fixed artwork from 1.0.x (no outside text goes into these).
  const H1 = '<span class="jx" aria-hidden="true">✡</span><svg class="lmark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2 46 24 24 46 2 24Z" fill="var(--panel)" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round"/><path d="M24 8 40 24 24 40 8 24Z" fill="none" stroke="var(--goldd)" stroke-width="1" opacity=".55"/><g fill="none" stroke="var(--gold)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 19.5h18m-4.5-4.5 4.5 4.5-4.5 4.5"/><path d="M33 29H15m4.5-4.5L15 29l4.5 4.5"/></g></svg><span class="jt"><i class="l1">PoE2</i><i class="l2">Flip Desk</i></span><span class="jx" aria-hidden="true">✡</span>';
  const JHDR = '<svg class="jham" viewBox="0 0 60 72" aria-hidden="true"><defs><linearGradient id="jhg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset="1" stop-color="#d4a017"/></linearGradient></defs><g fill="url(#jhg)"><rect x="18" y="7" width="8" height="34" rx="4"/><rect x="26" y="2" width="8" height="38" rx="4"/><rect x="34" y="7" width="8" height="34" rx="4"/><rect x="7" y="22" width="8" height="26" rx="4" transform="rotate(-14 11 48)"/><rect x="45" y="22" width="8" height="26" rx="4" transform="rotate(14 49 48)"/><rect x="11" y="30" width="38" height="36" rx="17"/></g><ellipse cx="30" cy="48" rx="10" ry="6" fill="#fff" stroke="#0038b8" stroke-width="2"/><circle cx="30" cy="48" r="3.8" fill="#2a5bd7"/><circle cx="30" cy="48" r="1.6" fill="#071a4d"/></svg><svg class="jmen" viewBox="0 -10 150 102" aria-hidden="true"><defs><linearGradient id="jg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#e2b313"/><stop offset="1" stop-color="#9a6c00"/></linearGradient><radialGradient id="jfg" cy=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd23a"/><stop offset="1" stop-color="#ff7a1a"/></radialGradient></defs><g fill="none" stroke="url(#jg)" stroke-width="4" stroke-linecap="round"><path d="M61 30A14 10.5 0 0 0 89 30"/><path d="M47 30A28 21 0 0 0 103 30"/><path d="M33 30A42 31.5 0 0 0 117 30"/><path d="M19 30A56 42 0 0 0 131 30"/><path d="M75 20V76"/></g><path d="M60 76h30l10 12H50z" fill="url(#jg)"/><rect x="16" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="30" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="44" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="58" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="86" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="100" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="114" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="128" y="18" width="6" height="12" rx="1" fill="#2a5bd7"/><rect x="72" y="6" width="6" height="14" rx="1" fill="#2a5bd7"/><ellipse class="fl" cx="19" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="33" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="47" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="61" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="89" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="103" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="117" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="131" cy="11" rx="3.2" ry="6" fill="url(#jfg)"/><ellipse class="fl" cx="75" cy="-1" rx="3.2" ry="6" fill="url(#jfg)"/></svg><span class="jchai">חי</span>';
  const JDECO = '<svg class="dr" viewBox="0 0 60 80" aria-hidden="true"><rect x="26" y="0" width="8" height="17" rx="3" fill="#e2b313"/><rect x="8" y="14" width="44" height="34" rx="5" fill="#0038b8" stroke="#e2b313" stroke-width="2"/><path d="M8 46h44L30 77z" fill="#002a8a" stroke="#e2b313" stroke-width="2" stroke-linejoin="round"/><text x="30" y="40" font-size="25" font-weight="700" fill="#ffe680" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif">ג</text></svg><svg class="dr" viewBox="0 0 60 80" aria-hidden="true"><rect x="26" y="0" width="8" height="17" rx="3" fill="#e2b313"/><rect x="8" y="14" width="44" height="34" rx="5" fill="#2a5bd7" stroke="#e2b313" stroke-width="2"/><path d="M8 46h44L30 77z" fill="#0038b8" stroke="#e2b313" stroke-width="2" stroke-linejoin="round"/><text x="30" y="40" font-size="25" font-weight="700" fill="#ffe680" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif">נ</text></svg>';
</script>
<!-- The header: title, the price strip, the look switch, and the tabs. Artwork as in 1.0.x. -->
<script lang="ts">
  import { app, VIEWS } from '../lib/app.svelte';
  import PriceStrip from './PriceStrip.svelte';
  import { setSkin, toggleMusic } from '../lib/looks.svelte';
  const NAMES: Record<string, string> = { live: 'Live', arbitrage: 'Arbitrage', flip: 'Flip', recipes: 'Recipes', reforge: 'Reforge', gems: 'Gems', trends: 'Trends', links: 'Links', data: 'Data' };
  const FACTS = '✡ Did you know? Jews are an ethnoreligious group and nation, tracing their roots to the Israelites of the ancient Near East 🕎 Judaism is one of the oldest monotheistic religions, and its central text is the Hebrew Bible, the Tanakh 🕎 About 15 million Jews live in the world today, most of them in Israel and the United States 🕎 The Torah, the first five books of the Bible, is read aloud in synagogue throughout the year 🕎 Traditional Jewish languages include Hebrew, Yiddish, Ladino and Judeo-Arabic 🕎 Shabbat is the weekly day of rest, from Friday sunset to Saturday nightfall 🕎 Hanukkah lasts eight nights: one more candle on the menorah each evening 🕎 Passover remembers the Exodus from Egypt, with a seder meal and matzo 🕎 Rosh Hashanah is the Jewish New Year, and Yom Kippur is the Day of Atonement 🕎 The Jewish calendar follows both the moon and the sun 🕎 Major communities: Ashkenazi, Sephardic and Mizrahi Jews, each with its own customs and cooking 🕎 Modern movements include Orthodox, Conservative, Reform and many more 🕎 The Talmud, centuries of discussion and debate, is the core of rabbinic Judaism 🕎 A bar or bat mitzvah marks coming of age, around 12 or 13 🕎 Tzedakah means charity, and tikkun olam means repairing the world 🕎 Bagels, challah, latkes, falafel and chicken soup: the best part of any holiday 🕎 Read more at en.wikipedia.org/wiki/Jews 🕎';
  const skin = $derived((void app.ver, ['dark', 'light', 'jew'].includes(app.st.skin) ? app.st.skin : 'dark'));
  const music = $derived((void app.ver, app.st.music !== false));
</script>

<header class="top">
  <div class="jban" aria-hidden="true"><div> {FACTS}  ✡  {FACTS} </div></div>
  <div class="row">
    <div>
      <h1>{@html H1}</h1>
      <span class="jbadge">Deluxe Bar Mitzvah Edition</span>
    </div>
    <div class="jhdr" aria-hidden="true">{@html JHDR}</div>
    <div class="topr">
      <div class="px" id="px" aria-label="Prices"><PriceStrip /></div>
      <div class="bar skinbar">
        <button class="btn sm" id="musicBtn" hidden={skin !== 'jew'} aria-pressed={music} title={music ? 'Stop Hava Nagila' : 'Play Hava Nagila'} onclick={toggleMusic}
          >{music ? '🔊 Music on' : '🔇 Music off'}</button
        ><span class="seg" id="skinSeg" role="group" aria-label="Look"
          >{#each [['dark', 'Dark'], ['light', 'Light'], ['jew', 'Jewish']] as [v, l] (v)}<button aria-pressed={skin === v} onclick={() => setSkin(v)}>{l}</button>{/each}</span
        >
      </div>
      {#if app.saveErr}<div class="bar"><span class="small neg">{app.saveErr}</span></div>{/if}
    </div>
  </div>
  <div class="jdeco" aria-hidden="true">{@html JDECO}</div>
  <nav class="tabs" id="tabs">
    {#each VIEWS as v (v)}<a href={'#' + v} aria-current={app.view === v ? 'page' : 'false'}>{NAMES[v]}</a>{/each}
  </nav>
</header>
