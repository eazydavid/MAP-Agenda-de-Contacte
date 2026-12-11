FROM gcc:13

WORKDIR /app

COPY main.cpp httplib.h json.hpp ./

RUN g++ -std=c++17 -O2 main.cpp -o server -lpthread

EXPOSE 8081

CMD ["./server"]