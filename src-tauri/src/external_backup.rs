// Copia de seguridad EXTERNA: deja la copia del dia tambien en una carpeta que
// elige el usuario (p. ej. una carpeta de OneDrive o Google Drive Desktop), para
// tener una copia FUERA del equipo sin montar nube propia.
//
// Por que un comando propio y no tauri-plugin-fs: el plugin solo deja escribir
// dentro de su "scope". La carpeta la elige el usuario (puede estar en otra
// unidad, como G:\ de Google Drive) y el permiso que da el selector de carpetas
// no se guarda entre reinicios. Aqui escribimos con std::fs y validamos los
// nombres para que solo se puedan tocar ficheros de copia nuestros.
//
// Estructura:  <carpeta>/<subcarpeta del usuario>/finanzas-AAAA-MM-DD.json.gz

use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

const PREFIX: &str = "finanzas-";
const SUFFIX: &str = ".json.gz";

/// finanzas-AAAA-MM-DD.json.gz (solo digitos y guiones en la fecha).
fn is_backup_name(name: &str) -> bool {
    if !name.starts_with(PREFIX) || !name.ends_with(SUFFIX) {
        return false;
    }
    let day = &name[PREFIX.len()..name.len() - SUFFIX.len()];
    day.len() == 10
        && day.chars().enumerate().all(|(i, c)| {
            if i == 4 || i == 7 {
                c == '-'
            } else {
                c.is_ascii_digit()
            }
        })
}

/// Subcarpeta por usuario: solo letras, digitos, '_' y '-'.
fn is_safe_sub(sub: &str) -> bool {
    !sub.is_empty()
        && sub.len() <= 80
        && sub
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn target_dir(dir: &str, sub: &str) -> Result<PathBuf, String> {
    let base = Path::new(dir);
    if !base.is_absolute() {
        return Err("La carpeta debe ser una ruta completa (p. ej. C:\\Users\\...\\OneDrive\\Copias).".into());
    }
    if !base.is_dir() {
        return Err(format!("La carpeta no existe o no esta disponible: {dir}"));
    }
    if !is_safe_sub(sub) {
        return Err("Subcarpeta de usuario no valida.".into());
    }
    Ok(base.join(sub))
}

fn list_backups(dir: &Path) -> Vec<(String, i64)> {
    let mut out = Vec::new();
    let Ok(entries) = fs::read_dir(dir) else {
        return out;
    };
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        if !is_backup_name(&name) {
            continue;
        }
        let modified = e
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as i64)
            .unwrap_or(0);
        out.push((name, modified));
    }
    // El nombre AAAA-MM-DD ordena por fecha: mas reciente primero.
    out.sort_by(|a, b| b.0.cmp(&a.0));
    out
}

/// Escribe la copia `name` en <dir>/<sub>/ y deja solo las `keep` mas
/// recientes. Devuelve la ruta completa del fichero escrito.
#[tauri::command]
pub fn external_backup_write(
    dir: String,
    sub: String,
    name: String,
    data: Vec<u8>,
    keep: u32,
) -> Result<String, String> {
    if !is_backup_name(&name) {
        return Err("Nombre de copia no valido.".into());
    }
    let target = target_dir(&dir, &sub)?;
    fs::create_dir_all(&target).map_err(|e| format!("No se pudo crear la carpeta: {e}"))?;

    // Restos .tmp de escrituras que fallaron antes (nadie mas los ve ni los
    // borra, y la nube los subiria).
    remove_stale_tmps(&target);

    // Escritura atomica: primero a .tmp y luego renombrar, para no dejar una
    // copia a medias si se corta (o si la nube sincroniza a mitad). NO se borra
    // el destino antes: fs::rename ya lo sustituye (tambien en Windows), y si
    // el rename falla (OneDrive bloquea el fichero mientras sincroniza) la
    // copia anterior de hoy sigue intacta.
    let path = target.join(&name);
    let tmp = target.join(format!("{name}.tmp"));
    if let Err(e) = fs::write(&tmp, &data) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("No se pudo escribir la copia: {e}"));
    }
    if let Err(e) = fs::rename(&tmp, &path) {
        let _ = fs::remove_file(&tmp);
        return Err(format!(
            "No se pudo guardar la copia (¿la carpeta esta sincronizando?): {e}"
        ));
    }

    let names: Vec<String> = list_backups(&target).into_iter().map(|(n, _)| n).collect();
    for old in backups_to_remove(&names, keep.max(1) as usize, MONTHLY_KEEP) {
        let _ = fs::remove_file(target.join(old));
    }
    Ok(path.to_string_lossy().to_string())
}

/// Ademas de las `keep` mas recientes, se conserva la PRIMERA copia de cada
/// uno de los ultimos MONTHLY_KEEP meses. Asi, si los datos se estropean (o se
/// vacian) sin que nadie lo note, las copias malas de cada dia no desplazan en
/// 10 dias a todas las buenas: quedan las de principio de mes.
const MONTHLY_KEEP: usize = 12;

/// Nombres (finanzas-AAAA-MM-DD.json.gz, ordenados de mas nuevo a mas viejo)
/// que sobran tras aplicar la retencion.
fn backups_to_remove(names_newest_first: &[String], keep: usize, monthly: usize) -> Vec<String> {
    use std::collections::{BTreeMap, HashSet};
    let mut conservar: HashSet<&str> = names_newest_first.iter().take(keep).map(|s| s.as_str()).collect();
    // mes (AAAA-MM) -> primera copia del mes (la de fecha menor).
    let mut primera_del_mes: BTreeMap<&str, &str> = BTreeMap::new();
    for n in names_newest_first {
        let mes = &n[PREFIX.len()..PREFIX.len() + 7];
        primera_del_mes.insert(mes, n.as_str()); // al ir de nuevo a viejo, gana la mas vieja
    }
    for (_, n) in primera_del_mes.iter().rev().take(monthly) {
        conservar.insert(n);
    }
    names_newest_first
        .iter()
        .filter(|n| !conservar.contains(n.as_str()))
        .cloned()
        .collect()
}

/// Borra los ficheros finanzas-*.json.gz.tmp que hayan quedado colgados.
fn remove_stale_tmps(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        if let Some(base) = name.strip_suffix(".tmp") {
            if is_backup_name(base) {
                let _ = fs::remove_file(e.path());
            }
        }
    }
}

#[derive(serde::Serialize)]
pub struct ExternalBackupInfo {
    /// Nombre de la copia mas reciente (finanzas-AAAA-MM-DD.json.gz).
    name: String,
    /// Fecha de modificacion del fichero, en ms desde epoch.
    modified_ms: i64,
    /// Cuantas copias hay en la carpeta.
    count: usize,
}

/// Copia mas reciente de <dir>/<sub>/, o None si no hay ninguna.
#[tauri::command]
pub fn external_backup_latest(
    dir: String,
    sub: String,
) -> Result<Option<ExternalBackupInfo>, String> {
    let target = target_dir(&dir, &sub)?;
    let all = list_backups(&target);
    let count = all.len();
    Ok(all.into_iter().next().map(|(name, modified_ms)| ExternalBackupInfo {
        name,
        modified_ms,
        count,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nombres_validos() {
        assert!(is_backup_name("finanzas-2026-12-11.json.gz"));
        assert!(!is_backup_name("finanzas-2026-12-1.json.gz"));
        assert!(!is_backup_name("../finanzas-2026-12-11.json.gz"));
        assert!(!is_backup_name("finanzas-2026/12/11.json.gz"));
        assert!(!is_backup_name("otro.json.gz"));
    }

    #[test]
    fn subcarpetas_seguras() {
        assert!(is_safe_sub("abc-123_X"));
        assert!(!is_safe_sub(".."));
        assert!(!is_safe_sub("a/b"));
        assert!(!is_safe_sub(""));
    }

    #[test]
    fn escribe_y_rota() {
        let base = std::env::temp_dir().join(format!("finanzas-ext-{}", std::process::id()));
        fs::create_dir_all(&base).unwrap();
        let dir = base.to_string_lossy().to_string();
        for d in 1..=4 {
            let name = format!("finanzas-2026-01-0{d}.json.gz");
            external_backup_write(dir.clone(), "u1".into(), name, vec![1, 2, 3], 2).unwrap();
        }
        let latest = external_backup_latest(dir.clone(), "u1".into()).unwrap().unwrap();
        assert_eq!(latest.name, "finanzas-2026-01-04.json.gz");
        // 2 mas recientes (03, 04) + la primera del mes (01).
        assert_eq!(latest.count, 3);
        assert!(external_backup_write(dir.clone(), "u1".into(), "malo.txt".into(), vec![], 2).is_err());
        assert!(external_backup_latest(base.join("no-existe").to_string_lossy().to_string(), "u1".into()).is_err());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn reescribir_el_mismo_dia_sustituye_y_limpia_tmp() {
        let base = std::env::temp_dir().join(format!("finanzas-ext2-{}", std::process::id()));
        let carpeta = base.join("u1");
        fs::create_dir_all(&carpeta).unwrap();
        let dir = base.to_string_lossy().to_string();
        let name = "finanzas-2026-02-10.json.gz".to_string();
        // Resto de un fallo anterior: debe desaparecer.
        fs::write(carpeta.join("finanzas-2026-02-09.json.gz.tmp"), b"x").unwrap();
        external_backup_write(dir.clone(), "u1".into(), name.clone(), vec![1], 10).unwrap();
        external_backup_write(dir.clone(), "u1".into(), name.clone(), vec![2, 2], 10).unwrap();
        assert_eq!(fs::read(carpeta.join(&name)).unwrap(), vec![2, 2]);
        let restos: Vec<_> = fs::read_dir(&carpeta)
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(restos.is_empty());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn retencion_conserva_la_primera_de_cada_mes() {
        // 40 dias seguidos (de mas nuevo a mas viejo): feb 1..28 y ene 20..31.
        let mut names: Vec<String> = (1..=28).map(|d| format!("finanzas-2026-02-{d:02}.json.gz")).collect();
        names.extend((20..=31).map(|d| format!("finanzas-2026-01-{d:02}.json.gz")));
        names.sort_by(|a, b| b.cmp(a));
        let quitar = backups_to_remove(&names, 10, 12);
        let quedan: Vec<&String> = names.iter().filter(|n| !quitar.contains(n)).collect();
        // 10 recientes (feb 19..28) + 1 de feb + 20 de ene.
        assert_eq!(quedan.len(), 12);
        assert!(quedan.contains(&&"finanzas-2026-02-01.json.gz".to_string()));
        assert!(quedan.contains(&&"finanzas-2026-01-20.json.gz".to_string()));
        assert!(!quedan.contains(&&"finanzas-2026-02-05.json.gz".to_string()));
    }
}
