import { t, profileLabel } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import { blankProfile, fold, type Profile } from "../domain/model";
import { changeProfile, insertAt, useStore } from "../store";
import { Dialog } from "./Dialog";

export function Profiles() {
  const { profile, db, commit, confirm } = useStore();
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Profile | "new" | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !ref.current?.contains(e.target))
        setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function edit(p: Profile | "new") {
    setOpen(false);
    setEditing(p);
    setError("");
  }
  function remove(p: Profile) {
    setOpen(false);
    const index = db.profiles.indexOf(p);
    confirm({
      title: t("Profili sil"),
      body:
        "“" +
        profileLabel(p.name) +
        t(
          "” profili, kategorileri ve tüm kayıtları kalıcı olarak silinsin mi? Bağlı gelir ve giderler de silinecek.",
        ),
      apply: (d) => {
        const profiles = d.profiles.filter((v) => v.id !== p.id);
        return {
          ...d,
          profiles,
          active: d.active === p.id ? profiles[0].id : d.active,
        };
      },
      undo: (d) => ({
        ...d,
        profiles: insertAt(d.profiles, index, p),
        active: p.id,
      }),
    });
  }
  return (
    <div
      ref={ref}
      className="profiles"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        className="btn profile-button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <UserRound />
        <span className="truncate">{profileLabel(profile.name)}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="popover">
          {db.profiles.map((p) => (
            <div className="flex items-center" key={p.id}>
              <button
                className="pick"
                onClick={() => {
                  commit((d) => ({ ...d, active: p.id }));
                  setOpen(false);
                }}
              >
                <span className="truncate">{profileLabel(p.name)}</span>
                {p.id === profile.id && <Check />}
              </button>
              <button
                className="icon"
                aria-label={t("Profili düzenle") + " · " + profileLabel(p.name)}
                onClick={() => edit(p)}
              >
                <Pencil />
              </button>
              <button
                className="icon"
                aria-label={t("Profili sil") + " · " + profileLabel(p.name)}
                disabled={db.profiles.length === 1}
                title={
                  db.profiles.length === 1
                    ? t("En az bir profil olmalı")
                    : t("Profili sil")
                }
                onClick={() => remove(p)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            className="pick w-full border-t mt-2 pt-3"
            onClick={() => edit("new")}
          >
            <Plus />
            {t("Yeni Profil")}
          </button>
        </div>
      )}
      {editing && (
        <Dialog
          title={editing === "new" ? t("Yeni Profil") : t("Profili düzenle")}
          close={() => setEditing(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (
                !name ||
                db.profiles.some(
                  (p) =>
                    p !== editing &&
                    (fold(name) === fold(p.name) ||
                      fold(profileLabel(name)) === fold(profileLabel(p.name))),
                )
              ) {
                setError(t("Benzersiz bir profil adı girin."));
                return;
              }
              const p = blankProfile(name);
              if (
                commit(
                  editing === "new"
                    ? (d) => ({
                        ...d,
                        profiles: [...d.profiles, p],
                        active: p.id,
                      })
                    : changeProfile(editing.id, (v) => ({
                        ...v,
                        name: name === profileLabel(v.name) ? v.name : name,
                      })),
                )
              )
                setEditing(null);
            }}
          >
            <label>
              {t("Profil adı")}
              <input
                data-focus
                required
                name="name"
                maxLength={60}
                defaultValue={
                  editing === "new" ? "" : profileLabel(editing.name)
                }
              />
            </label>
            {error && (
              <p role="alert" className="minus mt-2">
                {error}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setEditing(null)}
              >
                {t("Vazgeç")}
              </button>
              <button className="btn primary">{t("Kaydet")}</button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
