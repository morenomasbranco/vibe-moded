//! Added: the matches still to be played, as the VAR site lists them ("Preparar jogo"), for the "Jogo" tab.
//!
//! Only these two addresses of that one site are asked, and nothing is sent but the match chosen.

use std::time::Duration;

use eyre::{Context, Result};
use serde_json::Value;

use crate::error::Error;

const SITE: &str = "https://verifiedactionreports.vercel.app/api/glossario";
/// The site wakes up slowly, and asks others for the details of a match.
const PATIENCE: Duration = Duration::from_secs(40);

/// Every match of the next days.
#[tauri::command]
pub async fn upcoming_matches() -> Result<Value, Error> {
    Ok(ask("jogos", &[]).await?)
}

/// What the site knows of a match, with the teams and the competition written as it writes them.
#[tauri::command]
pub async fn match_facts(home: String, away: String, competition: Option<String>) -> Result<Value, Error> {
    let competition = competition.unwrap_or_default();
    let asked = [
        ("h", home.as_str()),
        ("a", away.as_str()),
        ("comp", competition.as_str()),
        ("mod", "futebol"),
    ];
    Ok(ask("curiosidades", &asked).await?)
}

async fn ask(what: &str, asked: &[(&str, &str)]) -> Result<Value> {
    let address = reqwest::Url::parse_with_params(&format!("{SITE}/{what}"), asked)?;
    let client = reqwest::Client::builder().timeout(PATIENCE).https_only(true).build()?;
    let answer = client.get(address).send().await.context("the VAR site did not answer")?;
    let whole = answer.error_for_status()?.json().await;
    whole.context("the VAR site answered something else")
}
