
import { StyleSheet, Text, View } from "react-native";
export default function ViajeScreen() {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>Mi Viaje</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,

        backgroundColor: "#0F1729",
        alignItems: "center",
        justifyContent: "center",
    },
    title: {
        color: "#FFFFFF",
        fontSize: 24,
        fontWeight: "bold",
    },
});