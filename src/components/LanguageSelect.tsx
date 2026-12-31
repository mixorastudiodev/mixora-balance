import { useState } from "react";
import { language, setLanguage, t } from "../i18n";

export function LanguageSelect() {
  const [failed, setFailed] = useState(false);
  return (
    <label>
      Dil / Language
      <select
        value={language}
        onChange={(e) => {
          try {
            setLanguage(e.target.value === "en" ? "en" : "tr");
            setFailed(false);
          } catch {
            setFailed(true);
          }
        }}
      >
        <option lang="tr" value="tr">
          Türkçe
        </option>
        <option lang="en" value="en">
          English
        </option>
      </select>
      {failed && (
        <small className="minus" role="alert">
          {t("Dil tercihi kaydedilemedi.")}
        </small>
      )}
    </label>
  );
}
