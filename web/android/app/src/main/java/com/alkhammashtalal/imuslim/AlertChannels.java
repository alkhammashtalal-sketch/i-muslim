package com.alkhammashtalal.imuslim;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The rules for the alerts' channel ids (AlertSoundsPlugin), with no Android in them so worker/test compiles and runs
 * them on the Mac (android-channels-279.test.ts).
 *
 * A downloaded sound's channel is alert-<key>-<sha12>, the hash of the file it rings, since Android keeps a channel's
 * sound for good. When the server serves a new edition of a sound (3 Dec 2026, next's Fajr clips), the app keeps the new
 * file and removes the old one, so the old channel points to a file that is gone: its alert posts with no sound. Two
 * rules close that:
 *   - stale: the other editions of the same key, deleted when the new edition's channel is made;
 *   - ready: channel:<key> names the edition whose file is kept, never whichever channel the system happens to list last
 *     (Android lists a package's channels in the order of their ids' hash codes, so the old one could win).
 */
final class AlertChannels {

    /** alert-<key>-<sha12>: a downloaded (or spoken) sound's channel. */
    static final Pattern HASHED = Pattern.compile("^alert-([a-z0-9-]+)-([0-9a-f]{12})$");

    private AlertChannels() {}

    /** The key of an alert channel's id: alert-<key>-<sha12> or alert-<key>; null for any other id. */
    static String key(String id) {
        if (id == null || !id.startsWith("alert-")) return null;
        Matcher m = HASHED.matcher(id);
        return m.matches() ? m.group(1) : id.substring("alert-".length());
    }

    /** The sha12 of a downloaded sound's channel id, or null. */
    static String hash(String id) {
        Matcher m = id == null ? null : HASHED.matcher(id);
        return m != null && m.matches() ? m.group(2) : null;
    }

    /** The channels to delete once `keep` (alert-<key>-<sha12>) is made: the same key with another hash. */
    static List<String> stale(String keep, Collection<String> ids) {
        List<String> out = new ArrayList<>();
        String key = key(keep);
        String hash = hash(keep);
        if (key == null || hash == null) return out;
        for (String id : ids) {
            String h = hash(id);
            if (h != null && !h.equals(hash) && key.equals(key(id))) out.add(id);
        }
        return out;
    }

    /**
     * channel:<key> → channel id. A downloaded sound's channel counts only when its hash is a kept file's (`kept`: the
     * sha12 of each file in files/sounds); a channel without a hash (the phone's sound, the calm tone, silent, vibrate)
     * counts as before, unless a kept edition with a hash has the same key. A key with no kept edition is left out, so
     * the alert falls back (adhan-sound.ts) instead of ringing a channel whose file is gone.
     */
    static Map<String, String> ready(Collection<String> ids, Set<String> kept) {
        Map<String, String> plain = new TreeMap<>();
        Map<String, String> hashed = new TreeMap<>();
        for (String id : ids) {
            String key = key(id);
            if (key == null) continue;
            String h = hash(id);
            if (h == null) plain.put(key, id);
            else if (kept.contains(h)) {
                // Two kept editions of one key cannot happen (prepare removes older editions); if it did, the same one
                // every time: the greater id.
                String had = hashed.get(key);
                if (had == null || id.compareTo(had) > 0) hashed.put(key, id);
            }
        }
        Map<String, String> out = new TreeMap<>();
        for (Map.Entry<String, String> e : plain.entrySet()) out.put("channel:" + e.getKey(), e.getValue());
        for (Map.Entry<String, String> e : hashed.entrySet()) out.put("channel:" + e.getKey(), e.getValue());
        return out;
    }
}
