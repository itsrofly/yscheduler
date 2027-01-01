use crypto::Signing;

fn main() {
    println!("Jwt Key: {}", Signing::generate_key())
}
