use engine::crypto::Encryption;

fn main() {
    println!("Encryption Key: {}", Encryption::generate_key())
}
