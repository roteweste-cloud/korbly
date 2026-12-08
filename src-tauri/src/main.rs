// Unterdrückt das Konsolenfenster in Windows-Release-Builds
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    korbly_lib::run()
}
