use engine::crypto::Signing;

fn main() {
    println!("Jwt Key: {}", Signing::generate_key())
}
