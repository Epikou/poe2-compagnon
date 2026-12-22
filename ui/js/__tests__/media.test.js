// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le lecteur media : ce qu'il comprend des liens, et la regle ferme : jamais le son du jeu.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { lienYoutube, chaineTwitch, adresseFichier, adresseDe, DEFAUT } from '../media-liens.js';

describe('lecteur media', () => {
  it('lit les liens YouTube : video, playlist, court, lien raccourci', () => {
    expect(lienYoutube('https://www.youtube.com/watch?v=jfKfPfyJRdk')).toEqual({ video: 'jfKfPfyJRdk', liste: null });
    expect(lienYoutube('youtu.be/jfKfPfyJRdk?t=3')).toEqual({ video: 'jfKfPfyJRdk', liste: null });
    expect(lienYoutube('https://youtube.com/playlist?list=PL123abc')).toEqual({ video: null, liste: 'PL123abc' });
    expect(lienYoutube('https://www.youtube.com/shorts/jfKfPfyJRdk').video).toBe('jfKfPfyJRdk');
    expect(lienYoutube('jfKfPfyJRdk').video).toBe('jfKfPfyJRdk');
    expect(lienYoutube('https://exemple.com/watch?v=jfKfPfyJRdk')).toBeNull();
    expect(lienYoutube('')).toBeNull();
  });
  it('lit une chaine Twitch, en nom ou en lien', () => {
    expect(chaineTwitch('https://www.twitch.tv/Lofigirl')).toBe('lofigirl');
    expect(chaineTwitch('lofigirl')).toBe('lofigirl');
    expect(chaineTwitch('pas une chaine !')).toBeNull();
  });
  it('sert un fichier du PC par son protocole, chemin encode', () => {
    expect(adresseFichier('C:\\Musique\\un titre.mp3', 'https:')).toBe('https://media.localhost/C%3A%5CMusique%5Cun%20titre.mp3');
  });
  it('ne touche jamais au son du jeu ni au melangeur de Windows', () => {
    const tout = readFileSync('ui/js/media.js', 'utf8') + readFileSync('src-tauri/src/media.rs', 'utf8');
    for (const mot of ['IAudioSessionManager', 'ISimpleAudioVolume', 'Win32_Media_Audio', 'SetMasterVolume', 'essai_sons']) expect(tout, mot).not.toContain(mot);
    expect(readFileSync('src-tauri/Cargo.toml', 'utf8')).not.toContain('Win32_Media_Audio');
  });
  it('l\'essai media a disparu', () => {
    const main = readFileSync('src-tauri/src/main.rs', 'utf8');
    expect(main).not.toMatch(/essai/);
    expect(readFileSync('vite.config.js', 'utf8')).not.toMatch(/essai/);
  });
  it('toutes les fenetres partagent les memes options du navigateur, sans ralentissement quand le jeu est devant', () => {
    const conf = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')).app.windows.map((w) => w.additionalBrowserArgs);
    const code = readFileSync('src-tauri/src/commands.rs', 'utf8').match(/BROWSER_ARGS: &str = "([^"]+)"/)[1];
    expect(new Set([...conf, code])).toEqual(new Set([code]));
    for (const o of ['CalculateNativeWinOcclusion', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']) expect(code).toContain(o);
  });
  it('le lecteur recoit les clics partout, sans bouton pour donner la souris ; les panneaux, eux, ne changent pas', () => {
    const page = readFileSync('ui/media.html', 'utf8') + readFileSync('ui/js/media.js', 'utf8');
    expect(page).not.toMatch(/media_mouse|media-main|id="main"/);
    expect(readFileSync('src-tauri/src/media.rs', 'utf8')).not.toMatch(/click_through|pass_clicks/);
  });
  it('○ fait sortir du mode edition (comme Echap) et rend la main au jeu', () => {
    expect(readFileSync('src-tauri/src/manette.rs', 'utf8')).toContain('app.emit_to("edition", "edition-pad", "back")');
    expect(readFileSync('src-tauri/src/manette.rs', 'utf8')).not.toContain('"quit"');
    const ed = readFileSync('src-tauri/src/edition.rs', 'utf8');
    const close = ed.slice(ed.indexOf('fn close(app: &AppHandle)'), ed.indexOf('pub fn follow_foreground'));
    expect(close).toMatch(/let _ = w\.hide\(\);[\s\S]*native::focus_game\(\);/);
  });
  it('comprend les liens complets colles tels quels', () => {
    expect(lienYoutube('https://youtu.be/tZ_ogSIntQU?si=ClhEgVnvad3AYmyf')).toEqual({ video: 'tZ_ogSIntQU', liste: null });
    expect(lienYoutube('https://www.youtube.com/watch?v=tZ_ogSIntQU&list=PLabc_12-x&index=3')).toEqual({ video: 'tZ_ogSIntQU', liste: 'PLabc_12-x' });
    expect(lienYoutube('https://music.youtube.com/watch?v=tZ_ogSIntQU').video).toBe('tZ_ogSIntQU');
    expect(chaineTwitch('https://www.twitch.tv/lofigirl')).toBe('lofigirl');
    expect(chaineTwitch('twitch.tv/lofigirl?referrer=raid')).toBe('lofigirl');
    expect(chaineTwitch('https://m.twitch.tv/lofigirl/videos')).toBe('lofigirl');
  });
  it('chaque source a son adresse par defaut : Lofi Girl sur Twitch, la playlist donnee sur YouTube', () => {
    expect(DEFAUT).toEqual({ tw: 'https://www.twitch.tv/lofigirl', yt: 'https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo' });
    expect(lienYoutube(DEFAUT.yt)).toEqual({ video: 'hYvK824FQK8', liste: 'PLQZuxG28VdTo' });
    // playlist introuvable : la video seule
    expect(readFileSync('ui/js/media.js', 'utf8')).toContain('onError: () => { if (l.liste && l.video && L === ici) { p.destroy?.(); youtube(true); } }');
    expect(adresseDe('tw', '')).toBe(DEFAUT.tw);
    expect(adresseDe('yt', '')).toBe(DEFAUT.yt);
    expect(lienYoutube(adresseDe('yt', '')).video).toBe('hYvK824FQK8');
    // l'adresse d'une autre source ne sert pas : on retombe sur celle par defaut
    expect(adresseDe('yt', 'https://www.twitch.tv/zerator')).toBe(DEFAUT.yt);
    expect(adresseDe('tw', DEFAUT.yt)).toBe(DEFAUT.tw);
    expect(adresseDe('pc', DEFAUT.tw)).toBe('');
    expect(adresseDe('tw', 'https://www.twitch.tv/zerator')).toBe('https://www.twitch.tv/zerator');
    expect(adresseDe('pc', 'D:\\Musique')).toBe('D:\\Musique');
    expect(adresseDe('sp', 'x')).toBe('');
  });
  it('Twitch en direct : ni precedent, ni lecture, ni suivant ; le volume reste', () => {
    const js = readFileSync('ui/js/media.js', 'utf8');
    expect(js).toContain("$('lire').hidden = M?.src === 'tw';");
    expect(js).not.toMatch(/\$\('(vol|muet)'\)\.hidden = [^;]*tw/);
  });
  it('en jeu, le lecteur se deplace par sa tete et se redimensionne, sans le mode edition', () => {
    const js = readFileSync('ui/js/media.js', 'utf8');
    expect(js).toMatch(/if \(!inFrame && !apercu\) \{[\s\S]*\$\('tete'\)\.addEventListener\('pointerdown'[\s\S]*drag_start', \{ mode: 'move' \}[\s\S]*querySelectorAll\('\.grip'\)[\s\S]*drag_start', \{ mode: 'size' \}[\s\S]*listen\('drag-end'[\s\S]*garde\(\{ pw: M\.pw \}\)/);
    expect(readFileSync('ui/media.html', 'utf8')).toContain('<i class="grip e"></i><i class="grip se"></i>');
    // la position deplacee est gardee avec le lecteur
    expect(readFileSync('src-tauri/src/commands.rs', 'utf8')).toMatch(/crate::media::LABEL \{[^}]*let m = &mut a\.settings\.media;\s*\(m\.x, m\.y, m\.rw, m\.rh\)/);
  });
  it('hors du mode edition, L3 + R3 : court, le menu radial ; long, masquer ; le choix « Mode edition » ouvre le mode edition', () => {
    const rs = readFileSync('src-tauri/src/manette.rs', 'utf8');
    expect(rs).toMatch(/Some\(Gesture::Short\) => \{\s*release\(&app\);\s*open_radial\(&app, true\)/);
    expect(rs).toMatch(/Some\(Gesture::Long\) => \{[^}]*\}\s*crate::toggle_overlay\(&app\)/);
    const pick = rs.slice(rs.indexOf('pub fn radial_pick'), rs.indexOf('pub fn radial_pick') + 900);
    expect(pick).toContain('crate::edition::open(&a, 0)');
    expect(pick).toContain('"play" => set_active(&app, true)');
    expect(readFileSync('src-tauri/src/main.rs', 'utf8')).toContain('manette::radial_pick,');
  });
  it('la fiche du lecteur s\'ouvre : chaque reglage qu\'elle montre existe, et « Se deplie vers : le haut / le bas »', async () => {
    const { FICHE_MEDIA } = await import('../menu.js');
    const pop = readFileSync('ui/js/popup.js', 'utf8');
    for (const [, k] of pop.matchAll(/FICHE_MEDIA\.(\w+)/g)) expect(FICHE_MEDIA[k], k).toBeDefined();
    expect(FICHE_MEDIA.up[2]).toEqual([[true, 'media.up.up'], [false, 'media.up.down']]);
    const { DICTS } = await import('../i18n.js');
    expect([DICTS.fr['media.unfold'], DICTS.fr['media.up.up'], DICTS.fr['media.up.down']]).toEqual(['Se déplie vers', 'le haut', 'le bas']);
    for (const l of ['us', 'es']) for (const k of ['media.unfold', 'media.up.up', 'media.up.down']) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
  });
  it('les pastilles : la note du lecteur sans pastille, « + note » pour l\'ajouter, « + » pour un panneau d\'infos seulement', () => {
    const js = readFileSync('ui/js/edition.js', 'utf8');
    expect(js).toContain("id: 'media+', cls: 'plus padplus note'");
    expect(js).toContain("if (id === '+') { ajouteInfos(); return; }");
    expect(js + readFileSync('ui/edition.html', 'utf8')).not.toMatch(/choixplus|data-ajout/);
    expect(js).not.toContain("...propre('media')");
  });
  it('le menu deroulant de l\'affichage passe par-dessus tout, hors de la barre qui defile', () => {
    expect(readFileSync('ui/js/edition.js', 'utf8')).toContain("$('#root').append(POPG);");
    expect(readFileSync('ui/css/edition.css', 'utf8')).toMatch(/\.pop-g\{position:fixed;/);
  });
});

describe('jamais de lecture automatique', () => {
  it("la fiche du lecteur n'offre pas de lecture automatique", async () => {
    const { FICHE_MEDIA } = await import('../menu.js');
    expect(FICHE_MEDIA.auto).toBeUndefined();
  });
});
