#define _WIN32_WINNT 0x0A00
#include "httplib.h"
#include "json.hpp"

#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
#include <cctype>
#include <mutex>

using json = nlohmann::json;

struct Contact {
    int id;
    std::string name;
    std::string email;
    std::string phone;
};

std::vector<Contact> contacts;
int next_id = 1;
std::mutex data_mutex;
const size_t MAX_NAME_LEN = 50;

std::string to_lower(const std::string& s) {
    std::string res = s;
    std::transform(res.begin(), res.end(), res.begin(),
                   [](unsigned char c) { return std::tolower(c); });
    return res;
}

bool is_valid_email(const std::string& email) {
    if (email.empty()) return false;
    size_t at_pos = email.find('@');
    if (at_pos == std::string::npos || at_pos == 0 || email.find('@', at_pos + 1) != std::string::npos) {
        return false;
    }
    std::string domain = email.substr(at_pos + 1);
    size_t dot_pos = domain.find('.');
    if (dot_pos == std::string::npos || dot_pos == 0 || dot_pos == domain.length() - 1) {
        return false;
    }
    return true;
}

bool is_valid_phone(const std::string& phone) {
    if (phone.empty()) return false;
    size_t start = (phone[0] == '+') ? 1 : 0;
    std::string digits = phone.substr(start);
    if (digits.length() != 10) return false;
    for (char c : digits) {
        if (!std::isdigit(static_cast<unsigned char>(c))) {
            return false;
        }
    }
    return true;
}

json contact_to_json(const Contact& c) {
    return json{
        {"id", c.id},
        {"name", c.name},
        {"email", c.email},
        {"phone", c.phone}
    };
}

void set_cors_headers(httplib::Response& res) {
    res.set_header("Access-Control-Allow-Origin", "*");
    res.set_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.set_header("Access-Control-Allow-Headers", "Content-Type");
}

int main() {
    httplib::Server svr;

    // Necesar pentru ca browserul să permită cererile POST din React
    svr.Options(R"(.*)", [](const httplib::Request&, httplib::Response& res) {
        set_cors_headers(res);
        res.status = 204;
    });

    // 1. POST /contacte - Adaugă un contact (fără categorie)
    svr.Post("/contacte", [](const httplib::Request& req, httplib::Response& res) {
        set_cors_headers(res);
        json body;
        try {
            body = json::parse(req.body);
        } catch (...) {
            res.status = 400;
            res.set_content(R"({"error":"invalid_json"})", "application/json");
            return;
        }

        if (!body.contains("name") || !body["name"].is_string() ||
            !body.contains("email") || !body["email"].is_string() ||
            !body.contains("phone") || !body["phone"].is_string()) {
            res.status = 400;
            res.set_content(R"({"error":"missing_or_invalid_fields"})", "application/json");
            return;
        }

        std::string name = body["name"];
        std::string email = body["email"];
        std::string phone = body["phone"];

        if (name.empty() || name.length() > MAX_NAME_LEN) {
            res.status = 400;
            res.set_content(R"({"error":"invalid_name"})", "application/json");
            return;
        }
        if (!is_valid_email(email)) {
            res.status = 400;
            res.set_content(R"({"error":"invalid_email"})", "application/json");
            return;
        }
        if (!is_valid_phone(phone)) {
            res.status = 400;
            res.set_content(R"({"error":"invalid_phone"})", "application/json");
            return;
        }

        std::lock_guard<std::mutex> lock(data_mutex);

        std::string normalized_email = to_lower(email);
        for (const auto& existing : contacts) {
            if (to_lower(existing.email) == normalized_email) {
                res.status = 409;
                res.set_content(R"({"error":"duplicate_email"})", "application/json");
                return;
            }
        }

        Contact created{next_id++, name, email, phone};
        contacts.push_back(created);

        res.status = 201;
        res.set_content(contact_to_json(created).dump(), "application/json");
    });

    // 2. GET /contacte - Listează toate contactele ordonate crescător după name
    svr.Get("/contacte", [](const httplib::Request&, httplib::Response& res) {
        set_cors_headers(res);
        std::lock_guard<std::mutex> lock(data_mutex);

        std::vector<Contact> result = contacts;
        std::sort(result.begin(), result.end(), [](const Contact& a, const Contact& b) {
            return a.name < b.name;
        });

        json arr = json::array();
        for (const auto& c : result) {
            arr.push_back(contact_to_json(c));
        }

        res.status = 200;
        res.set_content(arr.dump(), "application/json");
    });

    std::cout << "Serverul C++ ruleaza pe http://localhost:8081 (doar /contacte) ...\n";
    if (!svr.listen("0.0.0.0", 8081)) {
        std::cerr << "EROARE: Portul 8081 este ocupat!\n";
        return 1;
    }
    return 0;
}